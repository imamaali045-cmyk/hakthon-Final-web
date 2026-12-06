import jwt from 'jsonwebtoken';
import crypto from 'crypto';

// Runtime fallback key stays purely in memory when JWT_SECRET is not set
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured !== 'MY_JWT_SECRET') {
    return configured;
  }
  return EPHEMERAL_FALLBACK_SECRET;
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}
