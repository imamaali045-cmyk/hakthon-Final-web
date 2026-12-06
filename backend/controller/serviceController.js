import mongoose from 'mongoose';
import { Service } from '../model/Service.js';
import { ProviderProfile } from '../model/ProviderProfile.js';

export async function getServices(req, res, next) {
  try {
    const { category, city, area, search, verifiedOnly, providerProfileId, providerId } = req.query;
    const query = { isActive: true };

    if (typeof providerProfileId === 'string' && providerProfileId.trim()) {
      if (!mongoose.Types.ObjectId.isValid(providerProfileId.trim())) {
        return res.json({ services: [] });
      }
      query.providerProfile = providerProfileId.trim();
    }
    if (typeof providerId === 'string' && providerId.trim()) {
      if (!mongoose.Types.ObjectId.isValid(providerId.trim())) {
        return res.json({ services: [] });
      }
      query.provider = providerId.trim();
    }
    if (typeof category === 'string' && category.trim() && category !== 'All') {
      query.category = category.trim();
    }
    if (typeof city === 'string' && city.trim() && city !== 'All') {
      query.city = city.trim();
    }
    if (typeof area === 'string' && area.trim() && area !== 'All') {
      query.areasAvailable = area.trim();
    }
    if (typeof search === 'string' && search.trim()) {
      const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: safeRegex }, { description: safeRegex }, { category: safeRegex }];
    }

    let services = await Service.find(query)
      .populate('provider', 'name city area')
      .populate(
        'providerProfile',
        'businessName isVerified verificationStatus rating completedJobs experienceYears'
      )
      .sort({ createdAt: -1 })
      .lean();

    if (verifiedOnly === 'true') {
      services = services.filter((s) => s.providerProfile?.isVerified === true);
    }

    return res.json({ services });
  } catch (error) {
    next(error);
  }
}

export async function getServiceById(req, res, next) {
  try {
    const service = await Service.findById(req.params.id)
      .populate('provider', 'name city area')
      .populate(
        'providerProfile',
        'businessName isVerified verificationStatus rating completedJobs experienceYears bio'
      )
      .lean();

    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }
    return res.json({ service });
  } catch (error) {
    next(error);
  }
}

export async function createService(req, res, next) {
  try {
    const {
      title,
      category,
      description,
      basePrice,
      durationMinutes,
      city,
      areasAvailable,
      highlights,
      imageUrl,
    } = req.body;

    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ message: 'Service title and description are required.' });
    }

    const profile = await ProviderProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(400).json({ message: 'Complete your provider profile before listing a service.' });
    }

    const slugBase = title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${slugBase}-${Date.now().toString(36)}`;

    const service = await Service.create({
      title: title.trim(),
      slug,
      category: category || profile.category,
      description: description.trim(),
      basePrice: Number(basePrice) || profile.hourlyRate || 1500,
      durationMinutes: Number(durationMinutes) || 90,
      city: city || profile.city,
      areasAvailable:
        Array.isArray(areasAvailable) && areasAvailable.length > 0
          ? areasAvailable
          : profile.areas,
      highlights: Array.isArray(highlights) ? highlights : [],
      imageUrl:
        typeof imageUrl === 'string' && imageUrl.trim()
          ? imageUrl.trim()
          : '/src/assets/images/service_electrical_repair_1796540216171.jpg',
      provider: req.user._id,
      providerProfile: profile._id,
    });

    const populated = await Service.findById(service._id)
      .populate('provider', 'name city area')
      .populate(
        'providerProfile',
        'businessName isVerified verificationStatus rating completedJobs experienceYears'
      )
      .lean();

    return res.status(201).json({ service: populated });
  } catch (error) {
    next(error);
  }
}
