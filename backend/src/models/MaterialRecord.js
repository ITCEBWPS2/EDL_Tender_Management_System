const mongoose = require('mongoose');

const materialRecordSchema = new mongoose.Schema(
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
    item_code: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true
    },
    quantity: {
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
    payment_date: {
      type: Date,
      default: null
    },
    unit: {
      type: String,
      default: 'Nos',
      trim: true
    },
    awarded_supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null
    },
    awarded_to: {
      type: String,
      default: '',
      trim: true
    },
    award_date: {
      type: Date,
      default: null
    },
    award_group_id: {
      type: String,
      default: '',
      trim: true,
      index: true
    },
    award_total_price: {
      type: Number,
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

materialRecordSchema.pre('save', function (next) {
  if (this.total_price === undefined || this.total_price === null) {
    if (this.quantity !== undefined && this.unit_price !== undefined) {
      this.total_price = this.quantity * this.unit_price;
    }
  }
  next();
});

module.exports = mongoose.model('MaterialRecord', materialRecordSchema);
