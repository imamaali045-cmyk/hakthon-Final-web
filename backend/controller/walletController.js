import { User } from '../model/User.js';
import { Booking } from '../model/Booking.js';
import { WalletTransaction } from '../model/WalletTransaction.js';
import { generateReceiptNumber } from '../utils/trackingGenerator.js';
import { findExistingIdempotentTx } from '../utils/idempotency.js';
import { ensureOwnershipOrAdmin } from '../middleware/authMiddleware.js';
import { sendUserNotification } from '../utils/notificationHelper.js';

export async function getWalletSummary(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select('walletBalance name role').lean();
    const transactions = await WalletTransaction.find({ user: req.user._id })
      .populate('booking', 'trackingNumber serviceTitle status paymentStatus receiptNumber amount paidAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.json({
      walletBalance: user?.walletBalance ?? 0,
      transactions,
    });
  } catch (error) {
    next(error);
  }
}

export async function topUpWallet(req, res, next) {
  try {
    const amount = Number(req.body.amount);
    const idempotencyKey =
      req.headers['idempotency-key'] || req.body.idempotencyKey;

    if (!Number.isFinite(amount) || amount < 100 || amount > 100000) {
      return res.status(400).json({
        message: 'Top-up amount must be between PKR 100 and PKR 100,000.',
      });
    }

    if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
      const existing = await findExistingIdempotentTx(req.user._id, idempotencyKey);
      if (existing) {
        const currentUser = await User.findById(req.user._id).select('walletBalance').lean();
        return res.json({
          replayed: true,
          message: 'Top-up already applied.',
          walletBalance: currentUser?.walletBalance ?? existing.balanceAfter,
          transaction: existing,
        });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $inc: { walletBalance: amount } },
      { new: true }
    );

    const balanceAfter = updatedUser.walletBalance;
    const balanceBefore = balanceAfter - amount;

    const tx = await WalletTransaction.create({
      user: req.user._id,
      type: 'TopUp',
      amount,
      balanceBefore,
      balanceAfter,
      idempotencyKey:
        typeof idempotencyKey === 'string' && idempotencyKey.trim()
          ? idempotencyKey.trim()
          : null,
      description: `Simulated Sahulat Wallet top-up of PKR ${amount.toLocaleString()}`,
    });

    return res.status(201).json({
      replayed: false,
      message: `Added PKR ${amount.toLocaleString()} to Sahulat Wallet.`,
      walletBalance: balanceAfter,
      transaction: tx,
    });
  } catch (error) {
    if (error.code === 11000) {
      const key = req.headers['idempotency-key'] || req.body.idempotencyKey;
      const existing = await findExistingIdempotentTx(req.user._id, key);
      const user = await User.findById(req.user._id).select('walletBalance').lean();
      return res.json({
        replayed: true,
        message: 'Top-up already applied.',
        walletBalance: user?.walletBalance ?? existing?.balanceAfter ?? 0,
        transaction: existing,
      });
    }
    next(error);
  }
}

export async function payBookingWithWallet(req, res, next) {
  try {
    const idempotencyKey =
      req.headers['idempotency-key'] || req.body.idempotencyKey;

    if (typeof idempotencyKey !== 'string' || !idempotencyKey.trim()) {
      return res.status(400).json({
        message: 'Idempotency-Key is required to prevent duplicate wallet charges.',
      });
    }

    const cleanKey = idempotencyKey.trim();

    // 1. Check idempotency record first
    const existingTx = await findExistingIdempotentTx(req.user._id, cleanKey);
    if (existingTx) {
      const user = await User.findById(req.user._id).select('walletBalance').lean();
      const booking = existingTx.booking
        ? await Booking.findById(existingTx.booking._id || existingTx.booking)
            .populate('customer', 'name email phone city area')
            .populate('provider', 'name email phone city area')
            .populate('providerProfile', 'businessName isVerified rating category')
            .lean()
        : null;
      return res.json({
        replayed: true,
        message: 'Payment already processed safely (idempotent replay).',
        walletBalance: user?.walletBalance ?? existingTx.balanceAfter,
        transaction: existingTx,
        booking,
      });
    }

    // 2. Validate booking and ownership
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    if (String(booking.customer) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only pay for your own bookings.' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cancelled bookings cannot be paid.' });
    }

    if (booking.paymentStatus === 'Paid') {
      const existingBookingTx = await WalletTransaction.findOne({
        user: req.user._id,
        booking: booking._id,
        type: 'Debit',
      }).lean();
      const user = await User.findById(req.user._id).select('walletBalance').lean();
      return res.json({
        replayed: true,
        message: 'This booking has already been paid.',
        walletBalance: user?.walletBalance ?? 0,
        transaction: existingBookingTx,
        booking,
      });
    }

    // 3. Atomic conditional debit so concurrent requests cannot overdraft or double-charge
    const debitedUser = await User.findOneAndUpdate(
      { _id: req.user._id, walletBalance: { $gte: booking.amount } },
      { $inc: { walletBalance: -booking.amount } },
      { new: true }
    );

    if (!debitedUser) {
      return res.status(400).json({
        message: `Insufficient Sahulat Wallet balance. Required: PKR ${booking.amount.toLocaleString()}.`,
      });
    }

    const receiptNumber = await generateReceiptNumber();
    const balanceAfter = debitedUser.walletBalance;
    const balanceBefore = balanceAfter + booking.amount;

    let customerTx;
    try {
      customerTx = await WalletTransaction.create({
        user: req.user._id,
        booking: booking._id,
        type: 'Debit',
        amount: booking.amount,
        balanceBefore,
        balanceAfter,
        idempotencyKey: cleanKey,
        receiptNumber,
        description: `Payment for ${booking.serviceTitle} (${booking.trackingNumber})`,
      });
    } catch (err) {
      // Compensate wallet deduction if unique idempotencyKey raced
      await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: booking.amount } });
      if (err.code === 11000) {
        const replayedTx = await findExistingIdempotentTx(req.user._id, cleanKey);
        const current = await User.findById(req.user._id).select('walletBalance').lean();
        return res.json({
          replayed: true,
          message: 'Payment already processed safely (idempotent replay).',
          walletBalance: current?.walletBalance ?? replayedTx?.balanceAfter ?? 0,
          transaction: replayedTx,
          booking,
        });
      }
      throw err;
    }

    // 4. Mark booking paid & credit provider wallet
    booking.paymentStatus = 'Paid';
    booking.paidAt = new Date();
    booking.receiptNumber = receiptNumber;
    await booking.save();

    const updatedProvider = await User.findByIdAndUpdate(
      booking.provider,
      { $inc: { walletBalance: booking.amount } },
      { new: true }
    );

    if (updatedProvider) {
      await WalletTransaction.create({
        user: booking.provider,
        booking: booking._id,
        type: 'Credit',
        amount: booking.amount,
        balanceBefore: updatedProvider.walletBalance - booking.amount,
        balanceAfter: updatedProvider.walletBalance,
        receiptNumber,
        description: `Payout for ${booking.serviceTitle} (${booking.trackingNumber})`,
      });
    }

    const populatedBooking = await Booking.findById(booking._id)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified verificationStatus rating category')
      .lean();

    await sendUserNotification({
      recipientId: req.user._id,
      title: `Payment Receipt ${receiptNumber}`,
      message: `Paid PKR ${booking.amount.toLocaleString()} from Sahulat Wallet for ${booking.trackingNumber}.`,
      type: 'payment_receipt',
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    await sendUserNotification({
      recipientId: booking.provider,
      title: `Wallet Credited (${booking.trackingNumber})`,
      message: `PKR ${booking.amount.toLocaleString()} credited for ${booking.serviceTitle} (${receiptNumber}).`,
      type: 'payment_receipt',
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    return res.status(201).json({
      replayed: false,
      message: `Payment successful! Receipt ${receiptNumber} generated.`,
      walletBalance: balanceAfter,
      transaction: customerTx,
      booking: populatedBooking,
    });
  } catch (error) {
    next(error);
  }
}

export async function getReceipt(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.bookingId)
      .populate('customer', 'name email phone city area')
      .populate('provider', 'name email phone city area')
      .populate('providerProfile', 'businessName isVerified rating category')
      .lean();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }

    const canView =
      ensureOwnershipOrAdmin(booking.customer._id, req.user) ||
      String(booking.provider._id) === String(req.user._id);

    if (!canView) {
      return res.status(403).json({ message: 'Not authorized to view this receipt.' });
    }

    if (booking.paymentStatus !== 'Paid') {
      return res.status(400).json({ message: 'No receipt available until booking is paid.' });
    }

    const transaction = await WalletTransaction.findOne({
      booking: booking._id,
      type: 'Debit',
    }).lean();

    return res.json({
      receipt: {
        receiptNumber: booking.receiptNumber,
        trackingNumber: booking.trackingNumber,
        serviceTitle: booking.serviceTitle,
        category: booking.category,
        amount: booking.amount,
        paidAt: booking.paidAt,
        paymentMethod: 'Sahulat Wallet',
        customer: booking.customer,
        provider: booking.providerProfile?.businessName || booking.provider?.name,
        providerVerified: Boolean(booking.providerProfile?.isVerified),
        city: booking.city,
        area: booking.area,
        address: booking.address,
        scheduledDate: booking.scheduledDate,
        scheduledSlot: booking.scheduledSlot,
        transactionId: transaction?._id || null,
      },
    });
  } catch (error) {
    next(error);
  }
}
