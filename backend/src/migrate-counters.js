/**
 * migrate-counters.js
 * ===================
 * One-time migration: scans all existing tenders in the `records` collection
 * and initialises / updates the Counter documents so that newly auto-generated
 * sequence numbers continue *after* the highest existing sequence for each
 * type+year combination.
 *
 * HOW TO RUN:
 *   cd backend
 *   node src/migrate-counters.js
 *
 * Safe to run multiple times – it only ever increases a counter, never lowers it.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Record  = require('./models/Record');
const Counter = require('./models/Counter');

const MONGO_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  'mongodb://localhost:27017/tms';

async function run() {
  console.log('Connecting to MongoDB …');
  await mongoose.connect(MONGO_URI);
  console.log('Connected.');

  // Fetch every tender that matches the WPSII/<T|Q>/<YYYY>/<SEQ> pattern
  const records = await Record.find(
    { tender_number: /^WPSII\/[TQ]\/\d{4}\/\d+$/i },
    { tender_number: 1 }
  ).lean();

  console.log(`Found ${records.length} record(s) matching the WPSII format.`);

  // Build a map: key -> maxSeq
  const maxSeqs = {};

  for (const rec of records) {
    const match = rec.tender_number.match(
      /^WPSII\/([TQ])\/(\d{4})\/(\d+)$/i
    );
    if (!match) continue;

    const type = match[1].toUpperCase();
    const year = match[2];
    const seq  = parseInt(match[3], 10);
    const key  = `${type}-${year}`;

    if (!maxSeqs[key] || seq > maxSeqs[key]) {
      maxSeqs[key] = seq;
    }
  }

  if (Object.keys(maxSeqs).length === 0) {
    console.log('No existing WPSII tenders found – counters will start at 1 on first use.');
    await mongoose.disconnect();
    return;
  }

  // Upsert counters: only increase, never decrease
  for (const [key, maxSeq] of Object.entries(maxSeqs)) {
    const existing = await Counter.findOne({ key });

    if (!existing) {
      await Counter.create({ key, seq: maxSeq });
      console.log(`  Created counter  ${key} = ${maxSeq}`);
    } else if (existing.seq < maxSeq) {
      await Counter.updateOne({ key }, { $set: { seq: maxSeq } });
      console.log(`  Updated counter  ${key}: ${existing.seq} → ${maxSeq}`);
    } else {
      console.log(`  Skipped counter  ${key} (already at ${existing.seq} >= ${maxSeq})`);
    }
  }

  console.log('\nMigration complete.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
