/**
 * Migration script for Committee collection
 * - Ensures unique index on committee_number
 * - Sets default status='Active' on any records missing it
 * - Sets created_by_name to 'Admin' or 'System' if null/empty
 *
 * Usage:
 *   node backend/scripts/migrateCommittees.js          # Dry-run
 *   node backend/scripts/migrateCommittees.js --apply  # Execute changes
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Committee = require('../src/models/Committee');

async function run() {
  const isApply = process.argv.includes('--apply');
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';

  console.log('='.repeat(70));
  console.log(` Committee Migration: ${isApply ? 'APPLY MODE' : 'DRY RUN (no database changes)'}`);
  console.log('='.repeat(70));

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB.\n');

    const committees = await Committee.find({}).lean();
    console.log(`Found ${committees.length} committee record(s).\n`);

    let needUpdates = 0;
    for (const c of committees) {
      const updates = {};
      if (!c.status) updates.status = 'Active';
      if (!c.created_by_name && !c.created_by) updates.created_by_name = 'Admin (Legacy)';

      if (Object.keys(updates).length > 0) {
        needUpdates++;
        console.log(`- Committee ${c.committee_number || c._id} needs:`, updates);
        if (isApply) {
          await Committee.updateOne({ _id: c._id }, { $set: updates });
        }
      }
    }

    if (isApply) {
      // Ensure index
      console.log('\nEnsuring unique index on committee_number...');
      await Committee.collection.createIndex({ committee_number: 1 }, { unique: true });
      console.log('Index verified.');
      console.log(`\nSuccessfully migrated ${needUpdates} committee records.`);
    } else {
      console.log(`\nDry run complete. ${needUpdates} record(s) would be updated.`);
      console.log('Run with --apply to execute.');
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
