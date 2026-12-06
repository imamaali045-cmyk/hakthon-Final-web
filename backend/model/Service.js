import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: [
        'AC & Cooling',
        'Electrical & Solar',
        'Plumbing',
        'Home Healthcare',
        'Deep Cleaning',
        'Appliance Repair',
      ],
      required: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 800,
    },
    basePrice: {
      type: Number,
      required: true,
      min: 300,
    },
    durationMinutes: {
      type: Number,
      default: 90,
      min: 15,
    },
    city: {
      type: String,
      required: true,
      default: 'Lahore',
    },
    areasAvailable: {
      type: [String],
      default: ['Gulberg III', 'DHA Phase 5', 'Model Town'],
    },
    imageUrl: {
      type: String,
      default: '/src/assets/images/service_electrical_repair_1796540216171.jpg',
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    providerProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderProfile',
      required: true,
    },
    highlights: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Service = mongoose.models.Service || mongoose.model('Service', serviceSchema);
