import { Booking } from '../model/Booking.js';
import { ProviderProfile } from '../model/ProviderProfile.js';
import { User } from '../model/User.js';
import { SystemConfig } from '../model/Counter.js';
import { sendUserNotification } from '../utils/notificationHelper.js';
import { createExtraDummyCustomers, ensureDummyCustomers } from '../config/seed.js';

export async function getAdminAutomationSettings() {
  const configs = await SystemConfig.find({
    key: { $in: ['auto_approve_providers', 'auto_approve_bookings'] },
  }).lean();

  const map = Object.fromEntries(configs.map((c) => [c.key, c.value]));
  return {
    autoApproveProviders: map.auto_approve_providers === 'true',
    autoApproveBookings: map.auto_approve_bookings === 'true',
  };
}

export async function getAdminSettings(_req, res, next) {
  try {
    const settings = await getAdminAutomationSettings();
    return res.json(settings);
  } catch (error) {
    next(error);
  }
}

export async function updateAdminSettings(req, res, next) {
  try {
    const { autoApproveProviders, autoApproveBookings } = req.body;

    if (typeof autoApproveProviders === 'boolean') {
      await SystemConfig.findOneAndUpdate(
        { key: 'auto_approve_providers' },
        { $set: { value: String(autoApproveProviders) } },
        { upsert: true, new: true }
      );
    }

    if (typeof autoApproveBookings === 'boolean') {
      await SystemConfig.findOneAndUpdate(
        { key: 'auto_approve_bookings' },
        { $set: { value: String(autoApproveBookings) } },
        { upsert: true, new: true }
      );
    }

    const updated = await getAdminAutomationSettings();
    return res.json({
      message: 'Admin approval settings saved.',
      ...updated,
    });
  } catch (error) {
    next(error);
  }
}

export async function approveAllPendingRequests(req, res, next) {
  try {
    const pendingProviders = await ProviderProfile.find({
      verificationStatus: 'Pending',
    });

    for (const profile of pendingProviders) {
      profile.verificationStatus = 'Verified';
      profile.isVerified = true;
      profile.rejectionReason = '';
      profile.reviewedBy = req.user._id;
      profile.reviewedAt = new Date();
      await profile.save();

      if (profile.user) {
        try {
          await sendUserNotification({
            recipientId: profile.user,
            title: 'Sahulat Provider Verified',
            message: `${profile.businessName} has been approved and now carries the Verified badge.`,
            type: 'provider_verification',
          });
        } catch (notifErr) {
          console.warn('[Sahulat] Bulk provider notification skipped:', notifErr?.message || notifErr);
        }
      }
    }

    const requestedBookings = await Booking.find({ status: 'Requested' });

    for (const booking of requestedBookings) {
      booking.status = 'Accepted';
      booking.statusHistory.push({
        status: 'Accepted',
        note: 'Approved by Admin bulk approval.',
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedByRole: 'Admin',
      });
      await booking.save();

      if (booking.customer) {
        try {
          await sendUserNotification({
            recipientId: booking.customer,
            title: `Booking ${booking.trackingNumber}: Accepted`,
            message: `Your ${booking.serviceTitle} booking has been approved.`,
            type: 'booking_status',
            bookingId: booking._id,
            trackingNumber: booking.trackingNumber,
          });
        } catch (notifErr) {
          console.warn('[Sahulat] Bulk booking notification skipped:', notifErr?.message || notifErr);
        }
      }
    }

    return res.json({
      approvedProvidersCount: pendingProviders.length,
      approvedBookingsCount: requestedBookings.length,
      message: `Approved ${pendingProviders.length} provider request(s) and ${requestedBookings.length} booking request(s).`,
    });
  } catch (error) {
    next(error);
  }
}

export async function listCustomers(_req, res, next) {
  try {
    const customers = await User.find({ role: 'Customer' })
      .select('name email role phone city area walletBalance createdAt')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ customers });
  } catch (error) {
    next(error);
  }
}

export async function seedDummyCustomers(_req, res, next) {
  try {
    const baseInserted = await ensureDummyCustomers();
    const extraCreated = baseInserted > 0 ? [] : await createExtraDummyCustomers(3);
    const totalAdded = baseInserted + extraCreated.length;
    return res.status(201).json({
      addedCount: totalAdded,
      message: `Added ${totalAdded} dummy customer account(s) to the database.`,
    });
  } catch (error) {
    next(error);
  }
}

export async function getDashboardStats(_req, res, next) {
  try {
    const [
      totalBookings,
      paidSummary,
      byStatus,
      byCategory,
      byArea,
      providerCounts,
      totalCustomers,
    ] = await Promise.all([
      Booking.countDocuments(),
      Booking.aggregate([
        { $match: { paymentStatus: 'Paid' } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: '$amount' },
            paidCount: { $sum: 1 },
          },
        },
      ]),
      Booking.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
        { $sort: { count: -1 } },
      ]),
      Booking.aggregate([
        {
          $group: {
            _id: '$category',
            count: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$amount', 0] },
            },
          },
        },
        { $sort: { count: -1 } },
      ]),
      Booking.aggregate([
        {
          $group: {
            _id: { area: '$area', city: '$city' },
            count: { $sum: 1 },
            revenue: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$amount', 0] },
            },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      ProviderProfile.aggregate([
        { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
      ]),
      User.countDocuments({ role: 'Customer' }),
    ]);

    const providerSummary = { Pending: 0, Verified: 0, Rejected: 0 };
    for (const item of providerCounts) {
      providerSummary[item._id] = item.count;
    }

    return res.json({
      kpis: {
        totalBookings,
        simulatedRevenue: paidSummary[0]?.totalRevenue || 0,
        paidBookings: paidSummary[0]?.paidCount || 0,
        verifiedProviders: providerSummary.Verified,
        pendingProviders: providerSummary.Pending,
        rejectedProviders: providerSummary.Rejected,
        totalCustomers,
      },
      groupedByStatus: byStatus.map((s) => ({
        status: s._id,
        count: s.count,
        amount: s.amount,
      })),
      groupedByCategory: byCategory.map((c) => ({
        category: c._id,
        count: c.count,
        revenue: c.revenue,
      })),
      groupedByArea: byArea.map((a) => ({
        area: a._id.area,
        city: a._id.city,
        count: a.count,
        revenue: a.revenue,
      })),
    });
  } catch (error) {
    next(error);
  }
}
