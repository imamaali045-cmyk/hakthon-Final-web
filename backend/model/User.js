import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['Customer', 'Provider', 'Admin'],
      default: 'Customer',
      required: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '+92 300 0000000',
    },
    city: {
      type: String,
      trim: true,
      default: 'Lahore',
    },
    area: {
      type: String,
      trim: true,
      default: 'Gulberg III',
    },
    walletBalance: {
      type: Number,
      default: function () {
        return this.role === 'Customer' ? 15000 : 0;
      },
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
