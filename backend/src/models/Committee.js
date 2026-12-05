const mongoose = require('mongoose');

const committeeSchema = new mongoose.Schema(
  {
    committee_number: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    member1: {
      type: String,
      required: true,
      trim: true
    },
    member1_staff_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },

    member2: {
      type: String,
      required: true,
      trim: true
    },
    member2_staff_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },

    member3: {
      type: String,
      required: false,
      trim: true,
      default: ''
    },
    member3_staff_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },

    member4: {
      type: String,
      required: false,
      trim: true,
      default: ''
    },
    member4_staff_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null
    },

    additional_members: {
      type: [String],
      default: []
    },
    additional_members_staff_ids: {
      type: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Staff'
      }],
      default: []
    },

    appointed_date: {
      type: Date,
      default: null
    },

    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      required: true
    },

    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    importBatchId: {
      type: String,
      default: null,
      index: true
    },
    importedAt: {
      type: Date,
      default: null
    },
    importedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },

    created_by_name: {
      type: String,
      trim: true,
      default: ''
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

module.exports = mongoose.model('Committee', committeeSchema);
