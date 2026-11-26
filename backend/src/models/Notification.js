const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    // Recipient can be a specific user, or targeted to a role
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    role: {
      type: String,
      default: '',
      index: true
    },
    type: {
      type: String,
      default: 'workflow',
      enum: ['workflow', 'system', 'reminder', 'alert', 'committee', 'bec', 'bid_bond', 'return', 'email'],
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    tenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      default: null,
      index: true
    },
    tenderNumber: {
      type: String,
      default: '',
      trim: true
    },
    link: {
      type: String,
      default: '',
      trim: true
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: {
      createdAt: 'createdAt',
      updatedAt: 'updatedAt'
    },
    versionKey: false
  }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ role: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
// Expire notifications after 90 days (7,776,000 seconds)
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
