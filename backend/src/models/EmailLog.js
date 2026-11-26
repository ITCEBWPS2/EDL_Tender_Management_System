const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    tenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true,
      index: true
    },
    tenderNumber: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    recipientStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
      index: true
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },
    type: {
      type: String,
      enum: ['BEC_APPOINTMENT', 'BEC_REMOVED'],
      default: 'BEC_APPOINTMENT',
      required: true
    },
    recipientName: {
      type: String,
      required: true,
      trim: true
    },
    recipientEmail: {
      type: String,
      default: '',
      trim: true
    },
    to: {
      type: String,
      default: '',
      trim: true
    },
    cc: {
      type: String,
      default: '',
      trim: true
    },
    subject: {
      type: String,
      default: '',
      trim: true
    },
    role: {
      type: String,
      enum: ['chairman', 'member', 'Chairman', 'Member 1', 'Member 2', 'Member 3'],
      required: true
    },
    status: {
      type: String,
      enum: ['sent', 'failed', 'skipped', 'not_sent', 'Sent', 'Failed'],
      required: true
    },
    shortError: {
      type: String,
      default: null
    },
    fullError: {
      type: String,
      default: null
    },
    error: {
      type: String,
      default: null
    },
    warning: {
      type: String,
      default: null
    },
    messageId: {
      type: String,
      default: null
    },
    attemptCount: {
      type: Number,
      default: 1
    },
    retryCount: {
      type: Number,
      default: 0
    },
    lastAttemptAt: {
      type: Date,
      default: null
    },
    dispatchedBy: {
      type: String,
      default: 'System'
    },
    sentBy: {
      type: String,
      default: 'System'
    },
    sentAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    },
    versionKey: false
  }
);

emailLogSchema.index({ tenderId: 1, sentAt: -1 });
emailLogSchema.index({ type: 1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
