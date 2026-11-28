/**
 * Cleanup Draft Tenders Script
 *
 * Scans MongoDB for orphaned or temporary draft tender records (where tender_number starts with "DRAFT-").
 * By default, runs in DRY-RUN mode and reports all found records without making any changes.
 *
 * Usage:
 *   Dry-run mode (safe report):
 *     node scripts/cleanupDraftTenders.js
 *
 *   Permanent deletion mode:
 *     node scripts/cleanupDraftTenders.js --delete
 */

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const mongoose = require('mongoose');
const Record = require('../src/models/Record');
const TenderOpeningSheet = require('../src/models/TenderOpeningSheet');
const RecordDocument = require('../src/models/RecordDocument');
const AuditLog = require('../src/models/AuditLog');

const isDeleteMode = process.argv.includes('--delete');

async function main() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/ceb_wps2_tms';
  console.log('Connecting to MongoDB at:', mongoUri.replace(/\/\/.*@/, '//***@'));

  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB successfully.\n');

  try {
    // Find all records where tender_number starts with DRAFT-
    const draftRecords = await Record.find({
      tender_number: /^DRAFT-/i
    }).sort({ created_at: -1 });

    if (draftRecords.length === 0) {
      console.log('No temporary draft records (DRAFT-*) found in the database. Clean state!');
      await mongoose.disconnect();
      return;
    }

    console.log(`Found ${draftRecords.length} temporary draft record(s):\n`);
    console.log('---------------------------------------------------------------------------------------------------------');
    console.log(
      'ID'.padEnd(26) +
      'Tender Number'.padEnd(30) +
      'Created At'.padEnd(22) +
      'Opening Sheet'.padEnd(16) +
      'Docs'
    );
    console.log('---------------------------------------------------------------------------------------------------------');

    const details = [];

    for (const rec of draftRecords) {
      const openingSheet = await TenderOpeningSheet.findOne({ tender_id: rec._id }).lean();
      const docsCount = await RecordDocument.countDocuments({ record_id: rec._id });
      const auditCount = await AuditLog.countDocuments({ message: new RegExp(rec.tender_number, 'i') });

      const biddersCount = openingSheet?.bidders?.length || 0;
      const openingSheetStatus = openingSheet
        ? `Yes (${biddersCount} bdr)`
        : 'None';

      const createdAtStr = rec.created_at
        ? new Date(rec.created_at).toISOString().replace('T', ' ').slice(0, 19)
        : rec._id.getTimestamp().toISOString().replace('T', ' ').slice(0, 19);

      console.log(
        rec._id.toString().padEnd(26) +
        rec.tender_number.padEnd(30) +
        createdAtStr.padEnd(22) +
        openingSheetStatus.padEnd(16) +
        String(docsCount)
      );

      details.push({
        record: rec,
        openingSheet,
        docsCount,
        auditCount
      });
    }

    console.log('---------------------------------------------------------------------------------------------------------\n');

    if (!isDeleteMode) {
      console.log('>>> DRY-RUN COMPLETE: No changes were made to the database. <<<');
      console.log('\nTo permanently delete these draft records and their linked data, run:');
      console.log('  node scripts/cleanupDraftTenders.js --delete\n');
    } else {
      console.log('>>> DELETION MODE ACTIVATED: Deleting temporary draft records... <<<');
      let deletedCount = 0;

      for (const item of details) {
        const recId = item.record._id;
        await TenderOpeningSheet.deleteMany({ tender_id: recId });
        await RecordDocument.deleteMany({ record_id: recId });
        await Record.findByIdAndDelete(recId);
        deletedCount++;
      }

      console.log(`Successfully deleted ${deletedCount} temporary draft record(s) and their linked opening sheets/documents.`);
    }
  } catch (err) {
    console.error('Error during cleanup operation:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

main().catch(err => {
  console.error('Script failed:', err);
  process.exit(1);
});
