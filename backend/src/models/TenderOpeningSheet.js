const mongoose = require('mongoose');

const committeeMemberSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    designation: { type: String, default: '', trim: true },
    order: { type: Number, default: 1 }
  },
  { _id: false }
);

const itemRowSchema = new mongoose.Schema(
  {
    plCode: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    qty: { type: String, default: '', trim: true },
    unit: { type: String, default: 'Nos', trim: true }
  },
  { _id: false }
);

const tenderOpeningSheetSchema = new mongoose.Schema(
  {
    tender_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true,
      unique: true
    },
    tender_number: {
      type: String,
      default: '',
      trim: true
    },
    tender_description: {
      type: String,
      default: '',
      trim: true
    },
    opening_date: {
      type: Date,
      default: null
    },
    opening_time: {
      type: String,
      default: '10.00 A.M.',
      trim: true
    },
    table_columns: {
      type: [String],
      default: [
        'Name & Address of the Bidder',
        'Monthly Rental',
        'No. of sqft.',
        'Remarks'
      ]
    },
    row_count: {
      type: Number,
      default: 8,
      min: 1,
      max: 30
    },
    orientation: {
      type: String,
      enum: ['portrait', 'landscape'],
      default: 'portrait'
    },
    committee: {
      type: [committeeMemberSchema],
      default: []
    },
    bidders: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    sheet_type: {
      type: String,
      enum: [
        'building_rental',
        'vehicle_hiring',
        'security_services',
        'janitorial_services',
        'material_1',
        'material_2',
        'materials_supply',
        'lot_wise_bids',
        'poles_supply',
        'circuit_breakers',
        'bolts_nuts',
        'canteen_services',
        'it_related_items',
        'civil_boq_numbered',
        'civil_boq_named'
      ],
      default: 'building_rental'
    },
    // Civil BOQ template fields (backward compatible & optional)
    civil_bill_items: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    bill_items: {
      type: [mongoose.Schema.Types.Mixed],
      default: []
    },
    civil_bidders_per_page: {
      type: Number,
      default: null
    },
    civil_first_bidder_no: {
      type: Number,
      default: 1
    },
    civil_remarks_height: {
      type: String,
      enum: ['normal', 'tall'],
      default: 'normal'
    },
    civil_show_bid_bond: {
      type: Boolean,
      default: true
    },
    civil_show_duplicate: {
      type: Boolean,
      default: true
    },
    civil_show_remarks: {
      type: Boolean,
      default: true
    },
    lot_count: {
      type: Number,
      default: 6,
      min: 1,
      max: 20
    },
    bid_security_amount: {
      type: String,
      default: '5,000/-',
      trim: true
    },
    footer_text: {
      type: String,
      default: 'WPSII',
      trim: true
    },
    description_row_a: {
      type: String,
      default: 'Per Person per 12 hr. shift Without firearms',
      trim: true
    },
    description_row_b: {
      type: String,
      default: 'Total amount for 366 days & 4 Units(Excluding Taxes)',
      trim: true
    },
    items: {
      type: [itemRowSchema],
      default: []
    },
    location_rows: {
      type: [
        {
          name: { type: String, default: '' },
          janitors: { type: String, default: '' },
          supervisors: { type: String, default: '' },
          daysPerMonth: { type: String, default: '26' }
        }
      ],
      default: [
        { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
        { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
      ]
    },
    total_row_label: {
      type: String,
      default: 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)',
      trim: true
    },
    company_heading: {
      type: String,
      default: '',
      trim: true
    },
    sheet_description: {
      type: String,
      default: '',
      trim: true
    },
    overridden_fields: {
      type: [String],
      default: []
    },
    last_synced_values: {
      tender_number: { type: String, default: '' },
      tender_description: { type: String, default: '' },
      opening_date: { type: Date, default: null },
      sheet_type: { type: String, default: '' }
    },
    updated_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    generated_by: {
      type: String,
      default: ''
    },
    generated_at: {
      type: Date,
      default: Date.now
    },
    security_config: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    prices: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    canteen_show_total_row: {
      type: Boolean,
      default: false
    },
    canteen_show_applicant_names_in_header: {
      type: Boolean,
      default: false
    },
    canteen: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    merge_security_columns: {
      type: Boolean,
      default: false
    },
    show_pl_code: {
      type: Boolean,
      default: false
    },
    bolts_config: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    it_config: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    cb_delivery_place: {
      type: String,
      default: 'a) WPS II stores at Kolonnawa',
      trim: true
    },
    cb_config: {
      type: mongoose.Schema.Types.Mixed,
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

module.exports = mongoose.model('TenderOpeningSheet', tenderOpeningSheetSchema);
