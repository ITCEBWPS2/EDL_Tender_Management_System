const mongoose = require('mongoose');

const actionSchema = new mongoose.Schema(
  {
    add: { type: Boolean, default: false },
    view: { type: Boolean, default: false },
    edit: { type: Boolean, default: false },
    delete: { type: Boolean, default: false }
  },
  { _id: false }
);

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      unique: true,
      enum: ['super_admin', 'admin', 'ce_com', 'clerk1', 'clerk2', 'clerk3', 'procurement', 'user'],
      index: true
    },
    permissions: {
      type: Map,
      of: actionSchema,
      default: {}
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    updatedAt: {
      type: Date,
      default: null
    }
  },
  {
    versionKey: false
  }
);

module.exports = mongoose.model('RolePermission', rolePermissionSchema);
