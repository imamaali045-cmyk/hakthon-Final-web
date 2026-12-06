import mongoose from 'mongoose';
import { ProviderProfile } from '../model/ProviderProfile.js';
import { Service } from '../model/Service.js';
import { uploadProviderDocument } from '../config/cloudinary.js';
import { notifyAdmins, sendUserNotification } from '../utils/notificationHelper.js';
import { getAdminAutomationSettings } from './adminController.js';

export async function listPublicProviders(req, res, next) {
  try {
    const { category, city, search, verifiedOnly } = req.query;
    const query = {};

    if (verifiedOnly === 'true') {
      query.isVerified = true;
    }
    if (typeof category === 'string' && category.trim() && category !== 'All') {
      query.category = category.trim();
    }
    if (typeof city === 'string' && city.trim() && city !== 'All') {
      query.city = city.trim();
    }
    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ businessName: safeRegex }, { bio: safeRegex }, { category: safeRegex }];
    }

    const providers = await ProviderProfile.find(query)
      .select('-documents -rejectionReason -reviewedBy')
      .populate('user', 'name city area')
      .sort({ isVerified: -1, completedJobs: -1, createdAt: -1 })
      .lean();

    const providerIds = providers.map((p) => p._id);
    const serviceCountsAgg = await Service.aggregate([
      { $match: { isActive: true, providerProfile: { $in: providerIds } } },
      { $group: { _id: '$providerProfile', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(serviceCountsAgg.map((entry) => [String(entry._id), entry.count]));

    const enriched = providers.map((provider) => ({
      ...provider,
      serviceCount: countMap.get(String(provider._id)) || 0,
    }));

    return res.json({ providers: enriched });
  } catch (error) {
    next(error);
  }
}

export async function getProviderStorefront(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Provider storefront not found.' });
    }

    const profile = await ProviderProfile.findById(id)
      .select('-documents -rejectionReason -reviewedBy')
      .populate('user', 'name city area')
      .lean();

    if (!profile) {
      return res.status(404).json({ message: 'Provider storefront not found.' });
    }

    const services = await Service.find({ providerProfile: profile._id, isActive: true })
      .populate('provider', 'name city area')
      .populate(
        'providerProfile',
        'businessName isVerified verificationStatus rating completedJobs experienceYears'
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      providerProfile: profile,
      services,
    });
  } catch (error) {
    next(error);
  }
}

export async function listProviders(req, res, next) {
  try {
    const isAdmin = req.user?.role === 'Admin';
    const query = {};

    if (!isAdmin) {
      query.isVerified = true;
    } else if (typeof req.query.status === 'string' && req.query.status !== 'All') {
      query.verificationStatus = req.query.status;
    }

    const projection = isAdmin
      ? undefined
      : '-documents -rejectionReason -reviewedBy';

    const providers = await ProviderProfile.find(query)
      .select(projection)
      .populate('user', 'name email phone city area')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ providers });
  } catch (error) {
    next(error);
  }
}

export async function getMyProviderProfile(req, res, next) {
  try {
    const profile = await ProviderProfile.findOne({ user: req.user._id })
      .populate('user', 'name email phone city area')
      .lean();

    if (!profile) {
      return res.status(404).json({ message: 'Provider profile not found.' });
    }
    return res.json({ providerProfile: profile });
  } catch (error) {
    next(error);
  }
}

export async function submitProviderApplication(req, res, next) {
  try {
    const {
      businessName,
      category,
      city,
      areas,
      experienceYears,
      hourlyRate,
      bio,
      documentTitle,
    } = req.body;

    let profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      profile = new ProviderProfile({
        user: req.user._id,
        businessName: businessName?.trim() || `${req.user.name} Services`,
        category: category || 'AC & Cooling',
        city: city || req.user.city || 'Lahore',
      });
    }

    if (typeof businessName === 'string' && businessName.trim()) {
      profile.businessName = businessName.trim();
    }
    if (typeof category === 'string' && category.trim()) {
      profile.category = category.trim();
    }
    if (typeof city === 'string' && city.trim()) {
      profile.city = city.trim();
    }
    if (typeof areas === 'string' && areas.trim()) {
      profile.areas = areas
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
    } else if (Array.isArray(areas) && areas.length > 0) {
      profile.areas = areas.map((a) => String(a).trim()).filter(Boolean);
    }
    if (experienceYears !== undefined && experienceYears !== '') {
      profile.experienceYears = Number(experienceYears);
    }
    if (hourlyRate !== undefined && hourlyRate !== '') {
      profile.hourlyRate = Number(hourlyRate);
    }
    if (typeof bio === 'string') {
      profile.bio = bio.trim();
    }

    const uploadedDocs = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        const stored = await uploadProviderDocument(file);
        uploadedDocs.push({
          title:
            typeof documentTitle === 'string' && documentTitle.trim()
              ? documentTitle.trim()
              : file.originalname,
          fileName: file.originalname,
          mimeType: file.mimetype,
          url: stored.url,
          publicId: stored.publicId,
          size: file.size,
        });
      }
      profile.documents.push(...uploadedDocs);
    }

    if (profile.documents.length === 0) {
      return res.status(400).json({
        message: 'Please attach at least one CNIC, trade certificate, or license document (JPG, PNG, WebP, or PDF).',
      });
    }

    const { autoApproveProviders } = await getAdminAutomationSettings();

    if (autoApproveProviders) {
      profile.verificationStatus = 'Verified';
      profile.isVerified = true;
      profile.rejectionReason = '';
      profile.reviewedAt = new Date();
    } else {
      profile.verificationStatus = 'Pending';
      profile.isVerified = false;
      profile.rejectionReason = '';
    }

    await profile.save();

    if (autoApproveProviders) {
      await sendUserNotification({
        recipientId: profile.user,
        title: 'Sahulat Provider Verified',
        message: `${profile.businessName} has been automatically verified and now displays the Verified badge.`,
        type: 'provider_verification',
      });
      await notifyAdmins({
        title: 'Provider Auto-Approved',
        message: `${profile.businessName} (${profile.category}) was automatically verified per Admin settings.`,
        type: 'provider_verification',
      });
    } else {
      await notifyAdmins({
        title: 'Provider Verification Application',
        message: `${profile.businessName} (${profile.category}) submitted ${uploadedDocs.length || profile.documents.length} verification document(s) for review.`,
        type: 'provider_verification',
      });
    }

    const populated = await ProviderProfile.findById(profile._id)
      .populate('user', 'name email phone city area')
      .lean();

    return res.json({
      message: autoApproveProviders
        ? 'Verification application submitted and automatically approved.'
        : 'Verification application submitted successfully.',
      providerProfile: populated,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyProvider(req, res, next) {
  try {
    const { decision, rejectionReason } = req.body;
    if (!['Verified', 'Rejected'].includes(decision)) {
      return res.status(400).json({ message: 'Decision must be Verified or Rejected.' });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Provider profile not found.' });
    }

    const profile = await ProviderProfile.findById(req.params.id);
    if (!profile) {
      return res.status(404).json({ message: 'Provider profile not found.' });
    }

    if (decision === 'Rejected' && (typeof rejectionReason !== 'string' || !rejectionReason.trim())) {
      return res.status(400).json({ message: 'Please provide a clear reason when rejecting a provider.' });
    }

    profile.verificationStatus = decision;
    profile.isVerified = decision === 'Verified';
    profile.rejectionReason = decision === 'Rejected' ? rejectionReason.trim() : '';
    profile.reviewedBy = req.user._id;
    profile.reviewedAt = new Date();
    await profile.save();

    if (profile.user) {
      try {
        await sendUserNotification({
          recipientId: profile.user,
          title:
            decision === 'Verified'
              ? 'Sahulat Provider Verified'
              : 'Verification Application Update',
          message:
            decision === 'Verified'
              ? `Congratulations! ${profile.businessName} is now verified and displays the Sahulat Verified badge.`
              : `Your verification for ${profile.businessName} needs attention: ${profile.rejectionReason}`,
          type: 'provider_verification',
        });
      } catch (notifErr) {
        console.warn('[Sahulat] Provider verification notification skipped:', notifErr?.message || notifErr);
      }
    }

    const updated = await ProviderProfile.findById(profile._id)
      .populate('user', 'name email phone city area')
      .lean();

    return res.json({
      message: `Provider ${decision.toLowerCase()} successfully.`,
      providerProfile: updated,
    });
  } catch (error) {
    next(error);
  }
}
