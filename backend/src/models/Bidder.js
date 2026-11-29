const mongoose = require('mongoose');

function buildBidderSearchKey(name, address) {
  return `${String(name || '')} ${String(address || '')}`
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const bidderSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: '',
      trim: true
    },

    email: {
      type: String,
      default: '',
      trim: true
    },

    address: {
      type: String,
      default: ''
    },

    phone: {
      type: String,
      default: '',
      trim: true
    },

    contact: {
      type: String,
      default: '',
      trim: true
    },

    searchKey: {
      type: String,
      default: '',
      index: true
    },

    isActive: {
      type: Boolean,
      default: true
    },

    isImported: {
      type: Boolean,
      default: false
    },

    lastUsedAt: {
      type: Date,
      default: null
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

bidderSchema.pre('save', function (next) {
  this.searchKey = buildBidderSearchKey(this.name, this.address);
  if (this.phone && !this.contact) this.contact = this.phone;
  if (this.contact && !this.phone) this.phone = this.contact;
  next();
});

bidderSchema.statics.buildSearchKey = buildBidderSearchKey;

module.exports = mongoose.model('Bidder', bidderSchema);
