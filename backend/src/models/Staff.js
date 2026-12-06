const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      default: null,
      trim: true
    },

    phone: {
      type: String,
      default: '',
      trim: true
    },

    source: {
      type: String,
      default: 'system',
      trim: true
    },

    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    created_by_role: {
      type: String,
      default: '',
      trim: true
    },

    area: {
      type: String,
      default: ''
    },

    unit: {
      type: String,
      default: '',
      trim: true
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },

    designation: {
      type: String,
      default: ''
    },

    department_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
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

staffSchema.index({ department_id: 1 });

module.exports = mongoose.model('Staff', staffSchema);
