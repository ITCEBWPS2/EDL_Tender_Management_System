/**
 * Migration script: Check PL Codes against the new format (one letter + 4 digits, e.g. A0012)
 * and list legacy values (e.g. 6-digit codes like A123456 or non-conforming formats).
 *
 * Usage:
 *   node backend/scripts/migratePlCode.js          # Dry-run mode (lists non-matching records without modifying)
 *   node backend/scripts/migratePlCode.js --apply  # Normalize legacy values if possible
 *
 * Note: Does not run automatically.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Record = require('../src/models/Record');

const NEW_FORMAT_REGEX = /^[A-Za-z]\d{4}$/;
const SIX_DIGIT_FORMAT_REGEX = /^([A-Za-z])(?:00)?(\d{4})$/;

function convertLegacyPlCode(oldPl) {
  const str = String(oldPl).trim();
  // If it's already letter + 4 digits
  if (NEW_FORMAT_REGEX.test(str)) {
    return str.toUpperCase();
  }
  // If it's letter + 6 digits where the first 2 digits are '00', e.g. A000012 -> A0012
  const match = str.match(SIX_DIGIT_FORMAT_REGEX);
  if (match) {
    const letter = match[1].toUpperCase();
    const digits = match[2];
    return `${letter}${digits}`;
  }
  // Otherwise if letter + 6 digits, take the letter and last 4 digits (or leave as is if ambiguous)
  const generalSix = str.match(/^([A-Za-z])\d{2}(\d{4})$/);
  if (generalSix) {
    return `${generalSix[1].toUpperCase()}${generalSix[2]}`;
  }
  return null;
}

async function run() {
  const isApply = process.argv.includes('--apply');
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';

  console.log('='.repeat(70));
  console.log(` PL Code Format Verification / Migration: ${isApply ? 'APPLY MODE' : 'DRY RUN (no database changes)'}`);
  console.log('='.repeat(70));
  console.log(`Connecting to MongoDB: ${mongoUri.replace(/:([^:@]+)@/, ':****@')}`);

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB successfully.\n');

    // Find all records with a non-empty pl_code
    const records = await Record.find({
      pl_code: { $exists: true, $ne: '' }
    }).select('_id tender_number pl_code category').lean();

    console.log(`Scanning ${records.length} records with existing PL Codes...`);

    const nonConformingRecords = [];
    for (const rec of records) {
      const currentPl = String(rec.pl_code || '').trim();
      if (!NEW_FORMAT_REGEX.test(currentPl)) {
        const proposedPl = convertLegacyPlCode(currentPl);
        nonConformingRecords.push({
          id: rec._id,
          tenderNumber: rec.tender_number || '—',
          category: rec.category || '—',
          currentPl,
          proposedPl: proposedPl || '(manual review required)'
        });
      }
    }

    if (nonConformingRecords.length === 0) {
      console.log('\nAll existing PL Codes match the new format (/^[A-Z]\\d{4}$/) or are empty. Nothing to migrate!');
      await mongoose.disconnect();
      return;
    }

    console.log(`\nFound ${nonConformingRecords.length} record(s) not matching the new format (letter + 4 digits):\n`);
    console.table(
      nonConformingRecords.map(r => ({
        'Tender Number': r.tenderNumber,
        'Category': r.category,
        'Current PL Code': r.currentPl,
        'Proposed New Format': r.proposedPl
      }))
    );

    if (!isApply) {
      console.log('\nThis was a DRY RUN. No changes were made to the database.');
      console.log('To apply valid conversions, run: node backend/scripts/migratePlCode.js --apply');
    } else {
      console.log('\nApplying updates for convertible records...');
      let updatedCount = 0;
      for (const rec of nonConformingRecords) {
        if (rec.proposedPl && rec.proposedPl !== '(manual review required)') {
          await Record.updateOne(
            { _id: rec.id },
            { $set: { pl_code: rec.proposedPl } }
          );
          updatedCount++;
        }
      }
      console.log(`Successfully migrated ${updatedCount} record(s) to the new PL Code format!`);
    }
  } catch (err) {
    console.error('Migration error:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

run();
