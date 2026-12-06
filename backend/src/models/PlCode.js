const mongoose = require('mongoose');

const plCodeSchema = new mongoose.Schema(
  {
    plCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      uppercase: true
    },
    plCodeDisplay: {
      type: String,
      default: '',
      trim: true
    },
    category: {
      type: String,
      default: '',
      index: true,
      trim: true,
      uppercase: true
    },
    description: {
      type: String,
      default: '',
      trim: true
    },
    unit: {
      type: String,
      default: '',
      trim: true
    },
    price: {
      type: Number,
      default: null
    },
    priceListYear: {
      type: Number,
      default: null
    },
    active: {
      type: Boolean,
      default: true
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

module.exports = mongoose.model('PlCode', plCodeSchema);
