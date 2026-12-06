import { Router } from 'express';
import {
  getReceipt,
  getWalletSummary,
  payBookingWithWallet,
  topUpWallet,
} from '../controller/walletController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', protect, getWalletSummary);
router.post('/topup', protect, authorize('Customer'), topUpWallet);
router.post('/pay/:bookingId', protect, authorize('Customer'), payBookingWithWallet);
router.get('/receipt/:bookingId', protect, getReceipt);

export default router;
