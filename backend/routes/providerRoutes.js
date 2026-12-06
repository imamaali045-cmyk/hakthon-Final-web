import { Router } from 'express';
import {
  getMyProviderProfile,
  getProviderStorefront,
  listProviders,
  listPublicProviders,
  submitProviderApplication,
  verifyProvider,
} from '../controller/providerController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';
import { uploadDocumentsMiddleware } from '../middleware/uploadMiddleware.js';
import { verifyToken } from '../utils/jwt.js';
import { User } from '../model/User.js';

const router = Router();

async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.sub).select('-password');
      if (user) req.user = user;
    }
  } catch {
    // Public fallback
  }
  next();
}

router.get('/public', listPublicProviders);
router.get('/public/:id', getProviderStorefront);
router.get('/', optionalAuth, listProviders);
router.get('/me', protect, authorize('Provider'), getMyProviderProfile);
router.post(
  '/apply',
  protect,
  authorize('Provider'),
  uploadDocumentsMiddleware.array('documents', 5),
  submitProviderApplication
);
router.patch('/:id/verify', protect, authorize('Admin'), verifyProvider);
router.post('/:id/verify', protect, authorize('Admin'), verifyProvider);

export default router;
