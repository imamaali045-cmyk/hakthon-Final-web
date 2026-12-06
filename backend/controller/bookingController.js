import mongoose from 'mongoose';
import { Booking } from '../model/Booking.js';
import { Service } from '../model/Service.js';
import { ProviderProfile } from '../model/ProviderProfile.js';
import { generateTrackingNumber } from '../utils/trackingGenerator.js';
import { ensureOwnershipOrAdmin } from '../middleware/authMiddleware.js';
import { notifyAdmins, sendUserNotification } from '../utils/notificationHelper.js';
import { getAdminAutomationSettings } from './adminController.js';

const ALLOWED_TRANSITIONS = {
  Requested: ['Accepted', 'Cancelled'],
  Accepted: ['On the way', 'Cancelled'],
  'On the way': ['In Progress', 'Cancelled'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
};

export async function createBooking(req, res, next) {
  try {
    const { serviceId, area, address, scheduledDate, scheduledSlot, notes } = req.body;

    if (
      typeof serviceId !== 'string' ||
      typeof address !== 'string' ||
      !address.trim() ||
      typeof scheduledDate !== 'string' ||
      !scheduledDate.trim() ||
      typeof scheduledSlot !== 'string' ||
      !scheduledSlot.trim()
    ) {
      return res.status(400).json({
        message: 'Service, address, date, and time slot are required to create a booking.',
      });
    }

    const service = await Service.findById(serviceId)
      .populate('providerProfile')
      .lean();
    if (!service || !service.isActive) {
      return res.status(404).json({ message: 'Selected service was not found.' });
    }

    const trackingNumber = await generateTrackingNumber();
    const { autoApproveBookings } = await getAdminAutomationSettings();

    const initialHistory = [
      {
        status: 'Requested',
        note: `Booking ${trackingNumber} created by ${req.user.name}.`,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedByRole: 'Customer',
      },
    ];

    if (autoApproveBookings) {
      initialHistory.push({
        status: 'Accepted',
        note: 'Automatically approved per Admin Dashboard setting.',
        updatedBy: req.user._id,
        updatedByName: 'Sahulat Auto-Approval',
        updatedByRole: 'Admin',
      });
    }

    const booking = await Booking.create({
      trackingNumber,
      customer: req.user._id,
      provider: service.provider,
      providerProfile: service.providerProfile._id,
      service: service._id,
      serviceTitle: service.title,
      category: service.category,
      city: service.city,
      area: typeof area === 'string' && area.trim() ? area.trim() : service.areasAvailable[0] || req.user.area,
      address: address.trim(),
      scheduledDate: scheduledDate.trim(),
      scheduledSlot: scheduledSlot.trim(),
      notes: typeof notes === 'string' ? notes.trim() : '',
      amount: service.basePrice,
      status: autoApproveBookings ? 'Accepted' : 'Requested',
      statusHistory: initialHistory,
    });

    const populated = await Booking.findById(booking._id)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified verificationStatus rating category')
      .lean();

    await sendUserNotification({
      recipientId: service.provider,
      title: `New Job Alert (${trackingNumber})`,
      message: `${req.user.name} booked ${service.title} in ${booking.area}, ${booking.city} for ${booking.scheduledDate} (${booking.scheduledSlot}).`,
      type: 'booking_created',
      bookingId: booking._id,
      trackingNumber,
    });

    if (autoApproveBookings) {
      await sendUserNotification({
        recipientId: req.user._id,
        title: `Booking ${trackingNumber}: Accepted`,
        message: `Your ${service.title} request was automatically approved.`,
        type: 'booking_status',
        bookingId: booking._id,
        trackingNumber,
      });
    }

    await notifyAdmins({
      title: autoApproveBookings ? `Booking Auto-Approved (${trackingNumber})` : `New Booking ${trackingNumber}`,
      message: `${service.title} (${service.category}) in ${booking.area}, ${booking.city}${autoApproveBookings ? ' was auto-approved.' : '.'}`,
      type: 'booking_created',
      bookingId: booking._id,
      trackingNumber,
    });

    return res.status(201).json({
      message: autoApproveBookings
        ? `Booking ${trackingNumber} created and automatically approved.`
        : `Booking ${trackingNumber} created successfully.`,
      booking: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function getBookings(req, res, next) {
  try {
    const query = {};
    if (req.user.role === 'Customer') {
      query.customer = req.user._id;
    } else if (req.user.role === 'Provider') {
      query.provider = req.user._id;
    }

    const { status, category, area, search } = req.query;
    if (typeof status === 'string' && status !== 'All') {
      query.status = status;
    }
    if (typeof category === 'string' && category !== 'All') {
      query.category = category;
    }
    if (typeof area === 'string' && area !== 'All') {
      query.area = area;
    }
    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { trackingNumber: safeRegex },
        { serviceTitle: safeRegex },
        { area: safeRegex },
        { city: safeRegex },
      ];
    }

    const bookings = await Booking.find(query)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified verificationStatus rating category')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ bookings });
  } catch (error) {
    next(error);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified verificationStatus rating category')
      .lean();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const isCustomer = ensureOwnershipOrAdmin(booking.customer._id, req.user);
    const isProvider = String(booking.provider._id) === String(req.user._id);
    if (!isCustomer && !isProvider) {
      return res.status(403).json({ message: 'You do not have permission to view this booking.' });
    }

    return res.json({ booking });
  } catch (error) {
    next(error);
  }
}

export async function trackBookingPublic(req, res, next) {
  try {
    const rawTracking = req.params.trackingNumber;
    if (typeof rawTracking !== 'string' || !rawTracking.trim()) {
      return res.status(400).json({ message: 'Tracking number is required.' });
    }

    const booking = await Booking.findOne({
      trackingNumber: rawTracking.trim().toUpperCase(),
    })
      .populate('providerProfile', 'businessName isVerified rating')
      .lean();

    if (!booking) {
      return res.status(404).json({
        message: `No booking found with tracking ID ${rawTracking.trim().toUpperCase()}.`,
      });
    }

    return res.json({
      tracking: {
        trackingNumber: booking.trackingNumber,
        serviceTitle: booking.serviceTitle,
        category: booking.category,
        city: booking.city,
        area: booking.area,
        scheduledDate: booking.scheduledDate,
        scheduledSlot: booking.scheduledSlot,
        amount: booking.amount,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        providerName: booking.providerProfile?.businessName || 'Sahulat Partner',
        providerVerified: Boolean(booking.providerProfile?.isVerified),
        statusHistory: (booking.statusHistory || []).map((entry) => ({
          _id: entry._id,
          status: entry.status,
          note: entry.note,
          updatedByRole: entry.updatedByRole,
          timestamp: entry.timestamp,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateBookingStatus(req, res, next) {
  try {
    const { status, note } = req.body;
    if (typeof status !== 'string') {
      return res.status(400).json({ message: 'Status is required.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const isAdmin = req.user.role === 'Admin';
    const isProviderOwner =
      req.user.role === 'Provider' && String(booking.provider) === String(req.user._id);
    const isCustomerOwner =
      req.user.role === 'Customer' && String(booking.customer) === String(req.user._id);

    if (!isAdmin && !isProviderOwner && !isCustomerOwner) {
      return res.status(403).json({ message: 'Not authorized to update this booking.' });
    }

    if (isCustomerOwner && status !== 'Cancelled') {
      return res.status(403).json({ message: 'Customers can only cancel a requested or accepted booking.' });
    }

    const allowedNext = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!allowedNext.includes(status)) {
      return res.status(400).json({
        message: `Cannot transition booking from "${booking.status}" to "${status}".`,
      });
    }

    booking.status = status;
    booking.statusHistory.push({
      status,
      note:
        typeof note === 'string' && note.trim()
          ? note.trim()
          : `Status updated to ${status} by ${req.user.role}.`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      updatedByRole: req.user.role,
    });

    await booking.save();

    if (status === 'Completed') {
      await ProviderProfile.findByIdAndUpdate(booking.providerProfile, {
        $inc: { completedJobs: 1 },
      });
    }

    const populated = await Booking.findById(booking._id)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified verificationStatus rating category')
      .lean();

    // Notify Customer
    if (booking.customer && String(booking.customer) !== String(req.user._id)) {
      try {
        await sendUserNotification({
          recipientId: booking.customer,
          title: `Booking ${booking.trackingNumber}: ${status}`,
          message: `Your ${booking.serviceTitle} booking is now "${status}".`,
          type: 'booking_status',
          bookingId: booking._id,
          trackingNumber: booking.trackingNumber,
        });
      } catch (notifErr) {
        console.warn('[Sahulat] Customer booking notification skipped:', notifErr?.message || notifErr);
      }
    }

    // Notify Provider if Customer or Admin changed status
    if (booking.provider && String(booking.provider) !== String(req.user._id)) {
      try {
        await sendUserNotification({
          recipientId: booking.provider,
          title: `Booking ${booking.trackingNumber}: ${status}`,
          message: `${booking.serviceTitle} status changed to "${status}" by ${req.user.name}.`,
          type: 'booking_status',
          bookingId: booking._id,
          trackingNumber: booking.trackingNumber,
        });
      } catch (notifErr) {
        console.warn('[Sahulat] Provider booking notification skipped:', notifErr?.message || notifErr);
      }
    }

    return res.json({
      message: `Booking status updated to ${status}.`,
      booking: populated,
    });
  } catch (error) {
    next(error);
  }
}
