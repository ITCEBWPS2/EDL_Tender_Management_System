const mongoose = require('mongoose');
const {
  isPlCodeRequired,
  PL_CODE_REGEX,
  PL_CODE_ERROR_MESSAGE,
  normalizePlCode
} = require('../utils/plCodeRule');

const becMemberSubSchema = new mongoose.Schema(
  {
    staffId: { type: String, default: '' },
    name: { type: String, default: '', trim: true },
    designation: { type: String, default: '', trim: true },
    unit: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const recordSchema = new mongoose.Schema(
  {
    tender_number: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    tender_type: { type: String, default: '' },
    tender_year: { type: String, default: '' },
    tender_seq: { type: String, default: '' },

    pl_code: { type: String, trim: true, default: '' },
    items: {
      type: [
        {
          plCode: { type: String, trim: true, uppercase: true, default: '' },
          description: { type: String, trim: true, default: '' },
          quantity: { type: Number, default: null },
          unit: { type: String, trim: true, default: '' },
          unitPrice: { type: Number, default: null }
        }
      ],
      default: []
    },

    relevant_to: { type: String, default: '' },
    category: { type: String, default: '' },
    description: { type: String, default: '' },
    other: { type: String, default: '' },

    bid_start_date: { type: Date, default: null },
    paper_notice_date: { type: Date, default: null },
    bid_open_date: { type: Date, default: null },
    bid_closing_date: { type: Date, default: null },
    approved_date: { type: Date, default: null },

    file_sent_to_tec_date: { type: Date, default: null },
    file_sent_to_tec_second_time: { type: Date, default: null },

    // Bid Time Schedule (Section 3)
    time_schedule: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    bid_validity_from: { type: Date, default: null },
    bid_validity_to: { type: Date, default: null },
    bid_security_validity_from: { type: Date, default: null },
    bid_security_validity_to: { type: Date, default: null },

    // Opening Sheet
    opening_sheet_category_id: { type: String, default: '' },
    opening_sheet_type: { type: String, default: '' },
    opening_sheet_type_source: { type: String, enum: ['auto', 'manual', ''], default: '' },
    opening_sheet_remarks: { type: String, default: '' },
    opening_sheet_overridden: { type: Boolean, default: false },
    opening_sheet_data: { type: mongoose.Schema.Types.Mixed, default: null },

    // Bid Bond Requirements
    bid_bond_required: { type: Boolean, default: false },
    bid_bond_amount: { type: Number, default: null },
    bid_bond_validity_days: { type: Number, default: null },
    bid_bond_expiry_date: { type: Date, default: null },
    bid_bond_issuer: { type: String, default: '' },
    bid_bond_remarks: { type: String, default: '' },

    // Bid Bonds per Bidder
    bidBondSource: {
      type: String,
      enum: ['manual', 'opening_sheet'],
      default: 'manual'
    },
    bid_bonds: {
      type: [
        {
          bidderId: { type: String, default: '' },
          bidderName: { type: String, default: '' },
          bidderAddress: { type: String, default: '' },
          bidBondNumber: { type: String, default: '' },
          bondType: { type: String, enum: ['bank', 'piv', 'cheque', ''], default: '' },
          bank: { type: String, default: '' },
          branch: { type: String, default: '' },
          expiryDate: { type: Date, default: null },
          source: { type: String, enum: ['opening-sheet', 'manual'], default: 'opening-sheet' },
          verification: {
            status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
            verifiedBy: { type: String, default: '' },
            verifiedAt: { type: Date, default: null },
            remark: { type: String, default: '' }
          },
          createdBy: { type: String, default: '' },
          updatedAt: { type: Date, default: Date.now },

          // Legacy fields retained for backwards-compatibility with existing records
          amount: { type: Number, default: null },
          validityDays: { type: Number, default: null },
          issuer: { type: String, default: '' },
          reference: { type: String, default: '' },
          remarks: { type: String, default: '' },
          received: { type: Boolean, default: false }
        }
      ],
      default: []
    },

    bid_bond_number: { type: String, default: '' },
    bid_bond_type: { type: String, enum: ['bank', 'piv', 'cheque', ''], default: '' },
    bid_bond_bank: { type: String, default: '' },
    bid_bond_branch: { type: String, default: '' },
    bid_validity_period: { type: Date, default: null },

    bid_bond_verification_status: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending'
    },
    bid_bond_verified_by: { type: String, default: '' },
    bid_bond_verified_at: { type: Date, default: null },
    bid_bond_verification_note: { type: String, default: '' },

    remark: { type: String, default: '' },

    status: {
      type: String,
      default: 'Under Evaluation'
    },

    is_draft: {
      type: Boolean,
      default: false,
      index: true
    },

    tec_committee_number: { type: String, default: '' },
    tec_chairman: { type: String, default: '' },
    tec_member1: { type: String, default: '' },
    tec_member2: { type: String, default: '' },
    tec_member3: { type: String, default: '' },
    bec: {
      chairman: { type: becMemberSubSchema, default: () => ({}) },
      member1: { type: becMemberSubSchema, default: () => ({}) },
      member2: { type: becMemberSubSchema, default: () => ({}) },
      member3: { type: becMemberSubSchema, default: () => ({}) }
    },

    awarded_to: { type: String, default: '' },
    awarded_supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },

    ppc_item_number: { type: String, default: '', trim: true },
    ppc_date: { type: Date, default: null },

    service_agreement_start_date: {
      type: Date,
      default: null
    },
    service_agreement_end_date: {
      type: Date,
      default: null
    },

    bidder_tender_type: {
      type: String,
      enum: ['service_civil', 'material', ''],
      default: ''
    },

    date_of_award: {
      type: Date,
      default: null
    },
    delivery_period: {
      type: String,
      maxlength: 100,
      default: '',
      trim: true
    },

    performance_bond_number: {
      type: String,
      default: ''
    },

    performance_bond_type: {
      type: String,
      enum: ['bank', 'piv', 'cheque', ''],
      default: ''
    },

    performance_bond_bank: {
      type: String,
      default: ''
    },

    performance_bond_branch: {
      type: String,
      maxlength: 100,
      default: ''
    },

    performance_bond_remark: {
      type: String,
      default: ''
    },

    performance_bond_expiry: {
      type: Date,
      default: null
    },

    final_remark: {
      type: String,
      default: ''
    },

    clerk3_status: {
      type: String,
      default: ''
    },

    clerk3_remark: {
      type: String,
      default: ''
    },

    clerk3_final_remark: {
      type: String,
      default: ''
    },

    delay: {
      type: Number,
      default: 0
    },

    workflow_stage: {
      type: String,
      enum: ['clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed'],
      default: 'clerk1_pending',
      index: true
    },

    workflow_history: [
      {
        stage: { type: String, required: true },
        action: {
          type: String,
          enum: ['submitted', 'returned', 'completed', 'reopened'],
          required: true
        },
        by: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          default: null
        },
        by_name: { type: String, default: '' },
        by_email: { type: String, default: '' },
        role: { type: String, default: '' },
        note: { type: String, default: '' },
        at: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    },
    versionKey: false
  }
);

// Conditionally validate pl_code:
// - If category requires PL code (Materials, Goods, Stores, etc.), pl_code is required (unless it is a draft).
// - If a pl_code value is given, it must follow format: one letter (A-Z) followed by 5 digits (e.g. A02122).
// - Spaces and lowercase are normalized before validation and saving.
// - For other categories, pl_code is optional and may be empty.
// - Existing unchanged legacy values are preserved without blocking updates.
recordSchema.pre('validate', function(next) {
  if (Array.isArray(this.items) && this.items.length > 0 && (!this.isModified || this.isModified('items'))) {
    for (let i = 0; i < this.items.length; i++) {
      const normItemPl = normalizePlCode(this.items[i]?.plCode);
      if (this.items[i] && this.items[i].plCode !== undefined) {
        this.items[i].plCode = normItemPl;
      }
      if (normItemPl && !PL_CODE_REGEX.test(normItemPl)) {
        this.invalidate(`items.${i}.plCode`, PL_CODE_ERROR_MESSAGE);
      }
    }
  }

  if (this.is_draft) {
    // If it's a draft and pl_code is given, normalize & check format only
    const val = normalizePlCode(this.pl_code);
    if (this.pl_code !== undefined && this.pl_code !== null) {
      this.pl_code = val;
    }
    if (val && !PL_CODE_REGEX.test(val)) {
      this.invalidate('pl_code', PL_CODE_ERROR_MESSAGE);
    }
    return next();
  }

  if (!this.isNew && this.isModified && !this.isModified('pl_code') && !this.isModified('category')) {
    return next();
  }
  const val = normalizePlCode(this.pl_code);
  if (this.pl_code !== undefined && this.pl_code !== null) {
    this.pl_code = val;
  }
  if (!val) {
    if (this.category && isPlCodeRequired(this.category)) {
      this.invalidate('pl_code', `PL Code is required for ${String(this.category).trim()} tenders`);
    }
  } else {
    // If not newly modified on an existing document, allow legacy values to remain
    if (!this.isNew && this.isModified && !this.isModified('pl_code')) {
      return next();
    }
    if (!PL_CODE_REGEX.test(val)) {
      this.invalidate('pl_code', PL_CODE_ERROR_MESSAGE);
    }
  }
  next();
});

module.exports = mongoose.model('Record', recordSchema);
