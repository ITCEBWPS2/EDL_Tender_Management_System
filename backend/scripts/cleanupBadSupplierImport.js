/**
 * One-time cleanup script for bad supplier import records.
 * Usage:
 *   node scripts/cleanupBadSupplierImport.js           (DRY RUN - lists matching records)
 *   node scripts/cleanupBadSupplierImport.js --confirm (DELETES matching records)
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Bidder = require('../src/models/Bidder');

const PROTECTED_NAMES = new Set([
  'base hp (pvt) ltd',
  'dms electronics (pvt) ltd',
  'debug computer peripfherals (pvt) ltd',
  'debug computer peripherals (pvt) ltd',
  'ewis pheripherals (pvt) ltd',
  'ewis peripherals (pvt) ltd',
  'finco technologies (pvt) ltd',
  'genius associates (pvt) ltd',
  'leosys corporation (pvt) ltd',
  'lanka electrical co.',
  'lanka technology appliances (pvt) ltd',
  'lapro technologies (pvt) ltd'
]);

function isBadImportedName(name) {
  const s = String(name || '').trim();
  if (!s) return true;
  if (/^\d{1,3}$/.test(s)) return true;
  if (/^(\d+|No\.?\s*\d)/i.test(s)) return true;
  return false;
}

async function main() {
  const confirm = process.argv.includes('--confirm');
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    console.error('Missing MONGODB_URI in environment.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  const all = await Bidder.find({ isImported: true }).lean();

  const bad = all.filter((b) => {
    const lower = String(b.name || '').toLowerCase().trim();
    if (PROTECTED_NAMES.has(lower)) return false;
    return isBadImportedName(b.name);
  });

  console.log(`Found ${bad.length} bad imported supplier(s) out of ${all.length} imported records.`);
  console.log('First 20:', bad.slice(0, 20).map((b) => b.name));

  if (confirm && bad.length > 0) {
    const ids = bad.map((b) => b._id);
    const res = await Bidder.deleteMany({ _id: { $in: ids } });
    console.log(`Deleted ${res.deletedCount} bad supplier record(s).`);
  } else if (!confirm) {
    console.log('DRY RUN: No records deleted. Re-run with --confirm to delete.');
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
