const mongoose = require('mongoose');
const { isPlCodeRequired } = require('../utils/plCodeRule');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    description: {
      type: String,
      default: ''
    },

    requires_pl_code: {
      type: Boolean,
      default: function() {
        return isPlCodeRequired(this.name);
      }
    },

    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
      required: true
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

categorySchema.pre('save', function(next) {
  if (this.requires_pl_code === undefined || this.requires_pl_code === null) {
    this.requires_pl_code = isPlCodeRequired(this.name);
  }
  next();
});

module.exports = mongoose.model('Category', categorySchema);
