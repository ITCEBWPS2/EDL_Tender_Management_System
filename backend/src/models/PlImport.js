const mongoose = require('mongoose');

const plImportSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    year: {
      type: Number,
      required: true,
    },
    uploadedBy: {
      type: String,
      required: true,
      trim: true,
    },
    totalRows: {
      type: Number,
      default: 0,
    },
    created: {
      type: Number,
      default: 0,
    },
    updated: {
      type: Number,
      default: 0,
    },
    unchanged: {
      type: Number,
      default: 0,
    },
    skipped: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('PlImport', plImportSchema);
