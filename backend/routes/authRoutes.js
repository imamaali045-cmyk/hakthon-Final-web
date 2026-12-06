import { Router } from 'express';
import {
  bootstrapAdminPasscode,
  getAdminSetupStatus,
  getMe,
  login,
  register,
} from '../controller/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/admin-setup-status', getAdminSetupStatus);
router.post('/bootstrap-admin', bootstrapAdminPasscode);
router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);

export default router;
