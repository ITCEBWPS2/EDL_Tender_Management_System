const mongoose = require('mongoose');

const becLetterSchema = new mongoose.Schema(
  {
    tender_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true,
      unique: true
    },
    tender_number: {
      type: String,
      trim: true
    },
    tender_description: {
      type: String,
      trim: true
    },
    bid_closing_date: {
      type: Date,
      default: null
    },
    letter_date: {
      type: Date,
      default: Date.now
    },
    reference_no: {
      type: String,
      default: 'Director(WPSII)/CE(COM)/BEC/02',
      trim: true
    },
    subject_line1: {
      type: String,
      default: 'Appointment of Bid Evaluation Committee',
      trim: true
    },
    subject_line2: {
      type: String,
      default: '',
      trim: true
    },
    chairman_name: {
      type: String,
      default: '',
      trim: true
    },
    chairman_designation: {
      type: String,
      default: '',
      trim: true
    },
    chairman_unit: {
      type: String,
      default: '',
      trim: true
    },
    chairman_email: {
      type: String,
      default: '',
      trim: true
    },
    chairman_staff_id: {
      type: String,
      default: ''
    },
    member1_name: {
      type: String,
      default: '',
      trim: true
    },
    member1_designation: {
      type: String,
      default: '',
      trim: true
    },
    member1_unit: {
      type: String,
      default: '',
      trim: true
    },
    member1_email: {
      type: String,
      default: '',
      trim: true
    },
    member1_staff_id: {
      type: String,
      default: ''
    },
    member2_name: {
      type: String,
      default: '',
      trim: true
    },
    member2_designation: {
      type: String,
      default: '',
      trim: true
    },
    member2_unit: {
      type: String,
      default: '',
      trim: true
    },
    member2_email: {
      type: String,
      default: '',
      trim: true
    },
    member2_staff_id: {
      type: String,
      default: ''
    },
    member3_name: {
      type: String,
      default: '',
      trim: true
    },
    member3_designation: {
      type: String,
      default: '',
      trim: true
    },
    member3_unit: {
      type: String,
      default: '',
      trim: true
    },
    member3_email: {
      type: String,
      default: '',
      trim: true
    },
    member3_staff_id: {
      type: String,
      default: ''
    },
    overridden_fields: {
      type: [String],
      default: undefined
    },
    has_bec_sync_tracking: {
      type: Boolean,
      default: false
    },
    paper_notice_date: {
      type: Date,
      default: null
    },
    emailed_date: {
      type: Date,
      default: null
    },
    bid_calling_variant: {
      type: String,
      enum: ['emailed', 'paper'],
      default: 'paper'
    },
    closing_time: {
      type: String,
      default: '10.00 a.m.',
      trim: true
    },
    closing_day: {
      type: String,
      default: '',
      trim: true
    },
    report_due_date: {
      type: Date,
      default: null
    },
    signatory_name: {
      type: String,
      default: 'Eng. K.A.K. Jayathilake',
      trim: true
    },
    signatory_title: {
      type: String,
      default: 'Actg. Chief Engineer (Commercial & Admin)',
      trim: true
    },
    signatory_office: {
      type: String,
      default: 'Distribution Division 02',
      trim: true
    },
    footer_ref: {
      type: String,
      default: 'Clk1/CE(Com)',
      trim: true
    },
    office_address: {
      type: [String],
      default: [
        'Office of the Director (WPSII),',
        'Electricity Distribution Lanka (Private) Limited,',
        'No:644, Sri Jayawardenapura Mw.,',
        'Ethulkotte.'
      ]
    },
    copy_to_text: {
      type: String,
      default: '',
      trim: true
    },
    show_members_block: {
      type: Boolean,
      default: true
    },
    body_paragraphs: {
      type: [
        {
          id: { type: String, default: '' },
          text: { type: String, default: '' },
          bold: { type: Boolean, default: false },
          underline: { type: Boolean, default: false },
          type: { type: String, enum: ['text', 'membersBlock'], default: 'text' },
          spaceAfter: { type: String, enum: ['none', 'small', 'normal', 'large'], default: 'normal' }
        }
      ],
      default: undefined
    },
    generated_by: {
      type: String,
      default: ''
    },
    generated_at: {
      type: Date,
      default: Date.now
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

module.exports = mongoose.model('BecLetter', becLetterSchema);
