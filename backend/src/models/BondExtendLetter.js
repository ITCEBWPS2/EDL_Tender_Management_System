const mongoose = require('mongoose');

const singleLetterItemSchema = new mongoose.Schema(
  {
    bidderId: { type: String, default: '' },
    bidderName: { type: String, required: true, trim: true },
    bidderAddress: { type: String, default: '', trim: true },
    bondNumber: { type: String, default: '', trim: true },
    bidBondNumber: { type: String, default: '', trim: true }, // backward compat
    amount: { type: Number, default: 0 },
    bankName: { type: String, default: '', trim: true },
    bankBranch: { type: String, default: '', trim: true },
    bankAddress: { type: String, default: '', trim: true },
    expiryDate: { type: Date, default: null },
    extendUpToDate: { type: Date, default: null },
    yourRef: { type: String, default: '', trim: true },
    myRef: { type: String, default: '', trim: true },
    letterDate: { type: Date, default: Date.now },
    copyToManagerTitle: { type: String, default: 'The Manager' },
    custom_body: {
      enabled: { type: Boolean, default: false },
      salutation: { type: String, default: 'Dear Sir / Madam,' },
      showHeadingLines: { type: Boolean, default: true },
      paragraphs: [
        {
          id: { type: String, default: '' },
          text: { type: String, default: '' },
          bold: { type: Boolean, default: false },
          underline: { type: Boolean, default: false }
        }
      ],
      closing: { type: String, default: 'Thanking You.' },
      valediction: { type: String, default: 'Yours faithfully' }
    }
  },
  { _id: true }
);

const bondExtendLetterSchema = new mongoose.Schema(
  {
    tender_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true
    },
    bond_type: {
      type: String,
      enum: ['bid', 'performance'],
      default: 'bid'
    },
    tender_number: {
      type: String,
      default: '',
      trim: true
    },
    signatory_name: {
      type: String,
      default: 'Eng. H.P.C.S. Manchanayake',
      trim: true
    },
    signatory_title: {
      type: String,
      default: 'Chief Engineer (Commercial)',
      trim: true
    },
    signatory_division: {
      type: String,
      default: 'Western Province South II',
      trim: true
    },
    body_template: {
      salutation: { type: String, default: 'Dear Sir / Madam,' },
      showHeadingLines: { type: Boolean, default: true },
      paragraphs: [
        {
          id: { type: String, default: '' },
          text: { type: String, default: '' },
          bold: { type: Boolean, default: false },
          underline: { type: Boolean, default: false }
        }
      ],
      closing: { type: String, default: 'Thanking You.' },
      valediction: { type: String, default: 'Yours faithfully' }
    },
    letters: [singleLetterItemSchema],
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    updated_by: {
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

// Compound index so each tender can have one 'bid' document and one 'performance' document
bondExtendLetterSchema.index({ tender_id: 1, bond_type: 1 }, { unique: true });

module.exports = mongoose.model('BondExtendLetter', bondExtendLetterSchema);
