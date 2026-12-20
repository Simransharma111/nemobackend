
const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Optional only for compatibility with older payment records.
    // New QR payments do not save recipient details.
    merchantName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: undefined,
    },

    merchantVpa: {
      type: String,
      trim: true,
      lowercase: true,
      default: undefined,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    category: {
      type: String,
      required: true,
      enum: [
        'Food',
        'Transport',
        'Shopping',
        'Health',
        'Entertainment',
        'Other',
      ],
    },

    // Optional for new QR payments.
    description: {
      type: String,
      trim: true,
      maxlength: 120,
      default: undefined,
    },

    currency: {
      type: String,
      default: 'INR',
      enum: ['INR'],
    },

    reference: {
      type: String,
      required: true,
      unique: true,
    },

    paymentMethod: {
      type: String,
      enum: ['upi_intent', 'qr_scan_upi'],
      default: 'upi_intent',
    },

    status: {
      type: String,
      enum: [
        'initiated',
        'user_reported',
        'succeeded',
        'failed',
        'cancelled',
      ],
      default: 'initiated',
    },

    verificationSource: {
      type: String,
      default: null,
    },

    verifiedAt: {
      type: Date,
      default: null,
    },

    reportedPaidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ userId: 1, category: 1, status: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
