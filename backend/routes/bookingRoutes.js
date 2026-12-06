import { Router } from 'express';
import {
  createBooking,
  getBookingById,
  getBookings,
  trackBookingPublic,
  updateBookingStatus,
} from '../controller/bookingController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/track/:trackingNumber', trackBookingPublic);
router.get('/', protect, getBookings);
router.post('/', protect, authorize('Customer'), createBooking);
router.get('/:id', protect, getBookingById);
router.patch('/:id/status', protect, updateBookingStatus);
router.post('/:id/status', protect, updateBookingStatus);

export default router;
