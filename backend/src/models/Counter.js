const mongoose = require('mongoose');

/**
 * Counter model for atomic tender sequence generation.
 * Key format: "<T|Q>-<YYYY>"  e.g. "T-2026", "Q-2026"
 * seq = the highest sequence number *already issued* for that key.
 */
const counterSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    seq: {
      type: Number,
      default: 0,
      min: 0
    }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

module.exports = mongoose.model('Counter', counterSchema);
