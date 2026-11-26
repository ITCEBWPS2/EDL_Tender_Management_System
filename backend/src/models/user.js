const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },

    epf_number: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    role: {
      type: String,
      enum: [
        // 7 Canonical Roles
        'super_admin',
        'admin',
        'ce_com',
        'clerk1',
        'clerk2',
        'clerk3',
        'procurement',
        'user',
        // Legacy display aliases kept valid for existing documents
        'Super Admin',
        'Admin',
        'Procurement',
        'Clerk',
        'Clerk 1',
        'Clerk 2',
        'Clerk 3',
        'Clerk 4',
        'CECOM',
        'User'
      ],
      default: 'clerk1',
      required: true
    },

    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      required: true
    },

    last_login: {
      type: Date,
      default: null
    },

    must_change_password: {
      type: Boolean,
      default: true
    },

    password_changed_at: {
      type: Date,
      default: null
    },

    /* Password-reset token (SHA-256 hash of the raw token; raw token is never stored) */
    passwordResetTokenHash: {
      type: String,
      default: null
    },

    /* Expiry timestamp for the reset token (30 minutes from creation) */
    passwordResetExpires: {
      type: Date,
      default: null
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


userSchema.index({ role: 1 });

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
