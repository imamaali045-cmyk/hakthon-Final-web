import { Router } from 'express';
import {
  approveAllPendingRequests,
  getAdminSettings,
  getDashboardStats,
  listCustomers,
  seedDummyCustomers,
  updateAdminSettings,
} from '../controller/adminController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/stats', protect, authorize('Admin'), getDashboardStats);
router.get('/settings', protect, authorize('Admin'), getAdminSettings);
router.patch('/settings', protect, authorize('Admin'), updateAdminSettings);
router.post('/settings', protect, authorize('Admin'), updateAdminSettings);
router.post('/approve-all-pending', protect, authorize('Admin'), approveAllPendingRequests);
router.get('/customers', protect, authorize('Admin'), listCustomers);
router.post('/seed-customers', protect, authorize('Admin'), seedDummyCustomers);

export default router;
