const mongoose = require('mongoose');

const poleRecordSchema = new mongoose.Schema(
  {
    record_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Record',
      required: true,
      index: true
    },
    tender_number: {
      type: String,
      required: true,
      trim: true
    },
    pl_code: {
      type: String,
      default: '',
      trim: true
    },
    pole_type: {
      type: String,
      enum: ['RC', 'PS'],
      default: 'RC'
    },
    pole_length: {
      type: Number,
      required: true,
      min: 0
    },
    pole_weight: {
      type: Number,
      required: true,
      min: 0
    },
    computed_label: {
      type: String,
      default: ''
    },
    total_poles: {
      type: Number,
      required: true,
      min: 0
    },
    unit_price: {
      type: Number,
      required: true,
      min: 0
    },
    total_price: {
      type: Number,
      default: 0,
      min: 0
    },
    serial_number_assign: {
      type: String,
      default: '',
      trim: true
    },
    batch_no: {
      type: String,
      default: '',
      trim: true
    },
    batch_quantity: {
      type: Number,
      default: 0,
      min: 0
    },
    delivery_date: {
      type: Date,
      default: null
    },
    ready_letter_received_date: {
      type: Date,
      default: null
    },
    testing_team_appointed_date: {
      type: Date,
      default: null
    },
    team_members: {
      type: String,
      default: '',
      trim: true
    },
    test_report_received_on: {
      type: Date,
      default: null
    },
    delivered_quantity: {
      type: Number,
      default: 0,
      min: 0
    },
    grn_signed_date: {
      type: Date,
      default: null
    },
    payment_process_date: {
      type: Date,
      default: null
    },
    // Optional supplier award & inspection fields for Poles Report
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },
    supplier_name: {
      type: String,
      default: '',
      trim: true
    },
    awarded_date: {
      type: Date,
      default: null
    },
    performance_bond_expiry: {
      type: Date,
      default: null
    },
    delivery_due_date: {
      type: Date,
      default: null
    },
    tested_serial_numbers: {
      type: String,
      default: '',
      trim: true
    },
    test_pass: {
      type: String,
      enum: ['Yes', 'No', ''],
      default: ''
    },
    remarks: {
      type: String,
      default: '',
      trim: true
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

poleRecordSchema.pre('save', function (next) {
  if (this.total_poles && this.unit_price) {
    this.total_price = this.total_poles * this.unit_price;
  }
  const lengthStr = this.pole_length ? `${this.pole_length}m` : '';
  const weightStr = this.pole_weight ? `${this.pole_weight}kg` : '';
  const typeStr = this.pole_type || '';
  this.computed_label = `${lengthStr}/${weightStr} ${typeStr} Pole`.trim();
  next();
});

module.exports = mongoose.model('PoleRecord', poleRecordSchema);
