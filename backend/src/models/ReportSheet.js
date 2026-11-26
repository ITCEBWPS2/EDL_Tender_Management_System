const mongoose = require('mongoose');

const reportSheetSchema = new mongoose.Schema(
  {
    reportType: {
      type: String,
      required: true,
      enum: ['poles', 'materials', 'services'],
      index: true
    },
    rowOrder: {
      type: Number,
      required: true,
      default: 0
    },
    rowData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: {}
    },
    importBatchId: {
      type: String,
      default: null,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

reportSheetSchema.index({ reportType: 1, rowOrder: 1 });

module.exports = mongoose.model('ReportSheet', reportSheetSchema);
