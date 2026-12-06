import mongoose from 'mongoose';

export const BOOKING_STATUSES = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedByName: {
      type: String,
      required: true,
    },
    updatedByRole: {
      type: String,
      enum: ['Customer', 'Provider', 'Admin'],
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    providerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderProfile',
      required: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    serviceTitle: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
    },
    area: {
      type: String,
      required: true,
      index: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    scheduledDate: {
      type: String,
      required: true,
    },
    scheduledSlot: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    amount: {
      type: Number,
      required: true,
      min: 100,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Requested',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Paid'],
      default: 'Unpaid',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    receiptNumber: {
      type: String,
      default: null,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Enforce append-only immutability on statusHistory entries
bookingSchema.pre('save', async function () {
  if (this.isNew) return;
  if (!this.isModified('statusHistory')) return;

  const existing = await this.constructor
    .findById(this._id)
    .select('statusHistory')
    .lean();

  if (!existing) return;

  const prev = existing.statusHistory || [];
  const next = this.statusHistory || [];

  if (next.length < prev.length) {
    throw new Error('Status history entries are immutable and cannot be deleted.');
  }

  for (let i = 0; i < prev.length; i += 1) {
    if (
      String(prev[i]._id) !== String(next[i]._id) ||
      prev[i].status !== next[i].status ||
      prev[i].note !== next[i].note
    ) {
      throw new Error('Existing status history entries are immutable and cannot be modified.');
    }
  }
});

function blockHistoryMutation() {
  const update = this.getUpdate() || {};
  const forbiddenOps = ['$pull', '$pop', '$unset'];
  for (const op of forbiddenOps) {
    if (update[op]?.statusHistory !== undefined) {
      throw new Error('Status history cannot be deleted or unset.');
    }
  }
  if (update.$set?.statusHistory !== undefined || update.statusHistory !== undefined) {
    throw new Error('Status history cannot be overwritten directly; append via save().');
  }
}

bookingSchema.pre('findOneAndUpdate', blockHistoryMutation);
bookingSchema.pre('updateOne', blockHistoryMutation);
bookingSchema.pre('updateMany', blockHistoryMutation);

export const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
