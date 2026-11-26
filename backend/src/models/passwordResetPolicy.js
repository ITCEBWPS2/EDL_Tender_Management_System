// PasswordResetPolicy model
// Stores per-role password reset settings
// role: String (must match one of the defined roles)
// selfServiceResetEnabled: Boolean (default true)
// requireAdminApproval: Boolean (default false)
// tokenExpiryMinutes: Number (default 30)
// updatedBy: ObjectId of user who last modified
// updatedAt: Date

const mongoose = require('mongoose');

const PasswordResetPolicySchema = new mongoose.Schema(
  {
    role: { type: String, required: true, unique: true },
    selfServiceResetEnabled: { type: Boolean, default: true },
    requireAdminApproval: { type: Boolean, default: false },
    tokenExpiryMinutes: { type: Number, default: 30 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedAt: { type: Date, default: Date.now },
  },
  { collection: 'password_reset_policies' }
);

module.exports = mongoose.model('PasswordResetPolicy', PasswordResetPolicySchema);
