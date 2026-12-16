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

    additionalPhones: {
      type: [String],
      default: []
    },

    additionalEmails: {
      type: [String],
      default: []
    },

    fax: {
      type: String,
      default: '',
      trim: true
    },

    categories: {
      type: [
        {
          code: { type: String, default: '' },
          name: { type: String, default: '' }
        }
      ],
      default: []
    },

    areas: {
      type: [String],
      default: []
    },

    normalizedName: {
      type: String,
      default: '',
      trim: true,
      index: true
    },

    phones: {
      type: [String],
      default: []
    },

    emails: {
      type: [String],
      default: []
    },

    registrationNo: {
      type: String,
      default: '',
      trim: true
    },

    indexNo: {
      type: String,
      default: '',
      trim: true
    },

    indexByCategory: {
      type: [
        {
          categoryCode: { type: String, default: '' },
          categoryName: { type: String, default: '' },
          indexNo: { type: String, default: '' },
          area: { type: String, default: '' }
        }
      ],
      default: []
    },

    source: {
      type: String,
      enum: ['registration_book_2026', 'manual', 'excel', ''],
      default: 'manual'
    },

    notes: {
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
  this.normalizedName = String(this.name || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\(\s*pvt\s*\)/gi, '')
    .replace(/\b(pvt|private|ltd|limited|plc|inc|co|company)\b/gi, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (this.phone && !this.contact) this.contact = this.phone;
  if (this.contact && !this.phone) this.phone = this.contact;

  const phoneSet = Array.from(
    new Set([this.phone, this.contact, ...(this.phones || []), ...(this.additionalPhones || [])].map((p) => String(p || '').trim()).filter(Boolean))
  );
  this.phones = phoneSet;
  if (!this.phone && phoneSet[0]) this.phone = phoneSet[0];
  if (!this.contact && phoneSet[0]) this.contact = phoneSet[0];
  if (phoneSet.length > 1) this.additionalPhones = phoneSet.slice(1);

  const emailSet = Array.from(
    new Set([this.email, ...(this.emails || []), ...(this.additionalEmails || [])].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))
  );
  this.emails = emailSet;
  if (!this.email && emailSet[0]) this.email = emailSet[0];
  if (emailSet.length > 1) this.additionalEmails = emailSet.slice(1);

  next();
});

bidderSchema.statics.buildSearchKey = buildBidderSearchKey;

module.exports = mongoose.model('Bidder', bidderSchema);
