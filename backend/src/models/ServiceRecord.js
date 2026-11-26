const mongoose = require('mongoose');

const serviceRecordSchema = new mongoose.Schema(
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
    description: {
      type: String,
      default: '',
      trim: true
    },
    awarded_price: {
      type: Number,
      required: false,
      min: 0
    },
    // Optional fields for Services Report
    service_type: {
      type: String,
      enum: ['Janitorial', 'Security', 'Building', 'Vehicle', 'Retender', ''],
      default: '',
      trim: true
    },
    awarded_date: {
      type: Date,
      default: null
    },
    awarded_supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },
    awarded_supplier_name: {
      type: String,
      default: '',
      trim: true
    },
    awarded_price_ex_vat: {
      type: Number,
      default: null,
      min: 0
    },
    contract_start_date: {
      type: Date,
      default: null
    },
    contract_end_date: {
      type: Date,
      default: null
    },
    performance_bond_expiry: {
      type: Date,
      default: null
    },
    note: {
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

module.exports = mongoose.model('ServiceRecord', serviceRecordSchema);
