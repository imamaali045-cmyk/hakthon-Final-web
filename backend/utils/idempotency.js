import { WalletTransaction } from '../model/WalletTransaction.js';

/**
 * Ensures wallet mutations with the same (userId, idempotencyKey) execute at most once.
 * Returns { replayed: boolean, transaction } if already processed.
 */
export async function findExistingIdempotentTx(userId, idempotencyKey) {
  if (typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
    return null;
  }
  return WalletTransaction.findOne({
    user: userId,
    idempotencyKey: idempotencyKey.trim(),
  })
    .populate('booking', 'trackingNumber serviceTitle status paymentStatus receiptNumber amount paidAt')
    .lean();
}
