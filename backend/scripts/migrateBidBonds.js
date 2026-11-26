/**
 * Bid Bond Migration Script
 * Migrates existing tenders with old scalar bid bond fields into the bid_bonds[] array.
 *
 * Usage:
 *   node backend/scripts/migrateBidBonds.js --dry-run
 *   node backend/scripts/migrateBidBonds.js --run
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Record = require('../src/models/Record');

const isDryRun = process.argv.includes('--dry-run') || !process.argv.includes('--run');

async function migrate() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_wps2_tms';
  console.log(`Connecting to MongoDB at: ${mongoUri.replace(/:([^@]+)@/, ':****@')}`);
  await mongoose.connect(mongoUri);

  console.log(`\n======================================================`);
  console.log(`   BID BOND MIGRATION SCRIPT (${isDryRun ? 'DRY RUN' : 'LIVE EXECUTION'})`);
  console.log(`======================================================\n`);

  const records = await Record.find({}).lean();
  let totalRecords = records.length;
  let alreadyHasBidBonds = 0;
  let eligibleForMigration = 0;
  let noBidBondData = 0;

  const plannedUpdates = [];

  for (const rec of records) {
    const existingList = Array.isArray(rec.bid_bonds) ? rec.bid_bonds : [];
    if (existingList.length > 0) {
      alreadyHasBidBonds++;
      continue;
    }

    const hasLegacyData = (rec.bid_bond_number && rec.bid_bond_number.trim()) ||
                          (rec.bid_bond_bank && rec.bid_bond_bank.trim()) ||
                          rec.bid_validity_period;

    if (!hasLegacyData) {
      noBidBondData++;
      continue;
    }

    eligibleForMigration++;

    // Determine bidder name and address from opening sheet bidders if available
    const openingBidders = Array.isArray(rec.opening_sheet_data?.bidders)
      ? rec.opening_sheet_data.bidders
      : (Array.isArray(rec.bidders) ? rec.bidders : []);

    const firstBidder = openingBidders[0] || {};
    const bidderId = firstBidder.bidderId || `bidder_${Date.now()}_0`;
    const bidderName = firstBidder.name || 'Bidder 1';
    const bidderAddress = firstBidder.address || '';

    const newBidBond = {
      bidderId,
      bidderName,
      bidderAddress,
      bidBondNumber: rec.bid_bond_number || '',
      bank: rec.bid_bond_bank || '',
      branch: rec.bid_bond_branch || '',
      expiryDate: rec.bid_validity_period ? new Date(rec.bid_validity_period) : null,
      source: firstBidder.name ? 'opening-sheet' : 'manual',
      verification: {
        status: rec.bid_bond_verification_status || 'pending',
        verifiedBy: rec.bid_bond_verified_by || '',
        verifiedAt: rec.bid_bond_verified_at || null,
        remark: rec.bid_bond_verification_note || ''
      },
      createdBy: 'migration',
      updatedAt: new Date()
    };

    plannedUpdates.push({
      id: rec._id,
      tenderNumber: rec.tender_number,
      newBidBond
    });
  }

  console.log(`Total Records Scanned: ${totalRecords}`);
  console.log(`- Already have bid_bonds[]: ${alreadyHasBidBonds}`);
  console.log(`- Eligible for Migration:   ${eligibleForMigration}`);
  console.log(`- No bid bond data:         ${noBidBondData}\n`);

  if (plannedUpdates.length > 0) {
    console.log(`Sample Migrations (up to 5):`);
    plannedUpdates.slice(0, 5).forEach((p, idx) => {
      console.log(` [${idx + 1}] Tender: ${p.tenderNumber} (${p.id})`);
      console.log(`     Bidder: ${p.newBidBond.bidderName}`);
      console.log(`     Bond Number: ${p.newBidBond.bidBondNumber || '—'}, Bank: ${p.newBidBond.bank || '—'}, Branch: ${p.newBidBond.branch || '—'}`);
      console.log(`     Status: ${p.newBidBond.verification.status}\n`);
    });
  }

  if (isDryRun) {
    console.log(`[DRY RUN COMPLETE] No records were modified in the database.`);
    console.log(`Run with --run to apply changes.\n`);
  } else {
    console.log(`Applying changes to ${plannedUpdates.length} records...`);
    for (const update of plannedUpdates) {
      await Record.findByIdAndUpdate(update.id, {
        $set: { bid_bonds: [update.newBidBond] }
      });
    }
    console.log(`[MIGRATION COMPLETE] Successfully migrated ${plannedUpdates.length} records.\n`);
  }

  await mongoose.disconnect();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
