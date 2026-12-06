import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '../model/User.js';
import { ProviderProfile } from '../model/ProviderProfile.js';
import { SystemConfig } from '../model/Counter.js';
import { signToken } from '../utils/jwt.js';
import { notifyAdmins } from '../utils/notificationHelper.js';
import { getAdminAutomationSettings } from './adminController.js';

function getEnvAdminPasscode() {
  const raw = process.env.SAHULAT_ADMIN_PASSCODE?.trim();
  if (!raw) return '';
  const val = raw.replace(/^["']|["']$/g, '').trim();
  if (!val) return '';
  const upper = val.toUpperCase();
  if (
    upper.startsWith('MY_') ||
    upper.startsWith('YOUR_') ||
    upper.startsWith('REPLACE_') ||
    upper.startsWith('ENTER_') ||
    upper === 'SAHULAT_ADMIN_PASSCODE' ||
    upper === 'ADMIN_SIGNUP_PASSCODE' ||
    upper === 'CHANGE_ME' ||
    upper === 'PLACEHOLDER' ||
    upper === 'UNDEFINED' ||
    upper === 'NULL' ||
    (val.startsWith('<') && val.endsWith('>'))
  ) {
    return '';
  }
  return val;
}

function timingSafeMatch(input, expected) {
  const a = Buffer.from(String(input), 'utf8');
  const b = Buffer.from(String(expected), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function verifyAdminPasscode(candidate) {
  if (typeof candidate !== 'string' || !candidate.trim()) {
    return false;
  }
  const envCode = getEnvAdminPasscode();
  if (envCode) {
    return timingSafeMatch(candidate.trim(), envCode);
  }
  const stored = await SystemConfig.findOne({ key: 'admin_invite_hash' }).lean();
  if (!stored) {
    return false;
  }
  return bcrypt.compare(candidate.trim(), stored.value);
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    city: user.city,
    area: user.area,
    walletBalance: user.walletBalance,
    createdAt: user.createdAt,
  };
}

export async function getAdminSetupStatus(_req, res, next) {
  try {
    const envCode = getEnvAdminPasscode();
    if (envCode) {
      return res.json({
        configured: true,
        envManaged: true,
      });
    }
    const stored = await SystemConfig.findOne({ key: 'admin_invite_hash' }).lean();
    return res.json({
      configured: Boolean(stored),
      envManaged: false,
    });
  } catch (error) {
    next(error);
  }
}

export async function bootstrapAdminPasscode(req, res, next) {
  try {
    const envCode = getEnvAdminPasscode();
    if (envCode) {
      return res.status(403).json({
        message: 'Admin invite passcode is managed by environment configuration.',
      });
    }

    const existing = await SystemConfig.findOne({ key: 'admin_invite_hash' }).lean();
    if (existing) {
      return res.status(403).json({
        message: 'First-run admin invite passcode has already been claimed.',
      });
    }

    const { invitePasscode, name, email, password, phone, city, area } = req.body;
    if (
      typeof invitePasscode !== 'string' ||
      invitePasscode.trim().length < 6 ||
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      return res.status(400).json({
        message: 'Provide your name, valid email, password (min 6 chars), and an Admin invite passcode (min 6 chars).',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail }).lean();
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(invitePasscode.trim(), salt);

    await SystemConfig.create({
      key: 'admin_invite_hash',
      value: hash,
    });

    const adminUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'Admin',
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : '+92 300 1110001',
      city: typeof city === 'string' && city.trim() ? city.trim() : 'Lahore',
      area: typeof area === 'string' && area.trim() ? area.trim() : 'Gulberg III',
      walletBalance: 0,
    });

    const token = signToken(adminUser);
    return res.status(201).json({
      token,
      user: sanitizeUser(adminUser),
      providerProfile: null,
    });
  } catch (error) {
    next(error);
  }
}

export async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      role = 'Customer',
      phone,
      city,
      area,
      adminPasscode,
      businessName,
      category,
      experienceYears,
      hourlyRate,
      bio,
    } = req.body;

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      return res.status(400).json({
        message: 'Valid name, email, and password (at least 6 characters) are required.',
      });
    }

    const allowedRoles = ['Customer', 'Provider', 'Admin'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role selected.' });
    }

    if (role === 'Admin') {
      const validCode = await verifyAdminPasscode(adminPasscode);
      if (!validCode) {
        return res.status(403).json({
          message: 'Invalid or missing Admin invite passcode.',
        });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : '+92 300 0000000',
      city: typeof city === 'string' && city.trim() ? city.trim() : 'Lahore',
      area: typeof area === 'string' && area.trim() ? area.trim() : 'Gulberg III',
      walletBalance: role === 'Customer' ? 15000 : 0,
    });

    let providerProfile = null;
    if (role === 'Provider') {
      const { autoApproveProviders } = await getAdminAutomationSettings();
      providerProfile = await ProviderProfile.create({
        user: user._id,
        businessName:
          typeof businessName === 'string' && businessName.trim()
            ? businessName.trim()
            : `${user.name} Services`,
        category:
          typeof category === 'string' && category.trim()
            ? category.trim()
            : 'AC & Cooling',
        city: user.city,
        areas: [user.area],
        experienceYears: Number(experienceYears) || 2,
        hourlyRate: Number(hourlyRate) || 1800,
        bio: typeof bio === 'string' ? bio.trim() : '',
        verificationStatus: autoApproveProviders ? 'Verified' : 'Pending',
        isVerified: autoApproveProviders,
        reviewedAt: autoApproveProviders ? new Date() : undefined,
      });

      if (autoApproveProviders) {
        await notifyAdmins({
          title: 'Provider Auto-Approved',
          message: `${providerProfile.businessName} (${providerProfile.category}) was automatically verified upon signup.`,
          type: 'provider_verification',
        });
      }
    }

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
      providerProfile,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    let providerProfile = null;
    if (user.role === 'Provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id }).lean();
    }

    const token = signToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
      providerProfile,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    let providerProfile = null;
    if (user.role === 'Provider') {
      providerProfile = await ProviderProfile.findOne({ user: user._id }).lean();
    }
    return res.json({
      user: sanitizeUser(user),
      providerProfile,
    });
  } catch (error) {
    next(error);
  }
}
