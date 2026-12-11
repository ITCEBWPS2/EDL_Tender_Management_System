/**
 * Migration Script: Migrate legacy 'materials_supply' opening sheet type to 'material_1'
 *
 * Idempotent and DRY-RUN BY DEFAULT (no DB writes unless --apply is passed).
 * Scans both TenderOpeningSheet (sheet_type) and Record (opening_sheet_type) collections
 * for legacy values ('materials_supply', 'material_supply').
 *
 * Usage:
 *   Dry-run (default, safe):
 *     node backend/migrations/migrate_materials_supply_to_material_1.js
 *   Apply migration:
 *     node backend/migrations/migrate_materials_supply_to_material_1.js --apply
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const TenderOpeningSheet = require('../src/models/TenderOpeningSheet');
const Record = require('../src/models/Record');

const LEGACY_VALUES = ['materials_supply', 'material_supply'];

async function migrateMaterialsSupplyToMaterial1({ apply = false } = {}) {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log(`[Migration] Mode: ${apply ? 'APPLY (writes enabled)' : 'DRY-RUN (read-only preview)'}`);
  console.log(`[Migration] Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('[Migration] Connected to MongoDB successfully.');

    const sheetsToUpdate = await TenderOpeningSheet.find(
      { sheet_type: { $in: LEGACY_VALUES } },
      { _id: 1, tender_id: 1, tender_number: 1, sheet_type: 1 }
    ).lean();

    const recordsToUpdate = await Record.find(
      { opening_sheet_type: { $in: LEGACY_VALUES } },
      { _id: 1, tender_number: 1, opening_sheet_type: 1, opening_sheet_category_id: 1 }
    ).lean();

    console.log(`[Migration] Found ${sheetsToUpdate.length} TenderOpeningSheet document(s) with legacy sheet_type.`);
    sheetsToUpdate.forEach((doc) => {
      console.log(`  - Sheet ${doc._id} (tender: ${doc.tender_number || doc.tender_id}): "${doc.sheet_type}" -> "material_1"`);
    });

    console.log(`[Migration] Found ${recordsToUpdate.length} Record document(s) with legacy opening_sheet_type.`);
    recordsToUpdate.forEach((doc) => {
      console.log(`  - Record ${doc._id} (tender: ${doc.tender_number || 'N/A'}): "${doc.opening_sheet_type}" -> "material_1"`);
    });

    if (!apply) {
      console.log('[Migration] Dry-run complete. Re-run with --apply to commit updates.');
      return {
        apply: false,
        sheetsMatched: sheetsToUpdate.length,
        recordsMatched: recordsToUpdate.length,
        sheetsModified: 0,
        recordsModified: 0
      };
    }

    let sheetsModified = 0;
    let recordsModified = 0;

    if (sheetsToUpdate.length > 0) {
      const sheetRes = await TenderOpeningSheet.updateMany(
        { sheet_type: { $in: LEGACY_VALUES } },
        { $set: { sheet_type: 'material_1' } }
      );
      sheetsModified = sheetRes.modifiedCount || 0;
    }

    if (recordsToUpdate.length > 0) {
      const recRes = await Record.updateMany(
        { opening_sheet_type: { $in: LEGACY_VALUES } },
        { $set: { opening_sheet_type: 'material_1' } }
      );
      recordsModified = recRes.modifiedCount || 0;
    }

    console.log(`[Migration] Applied updates: ${sheetsModified} TenderOpeningSheet(s), ${recordsModified} Record(s) updated to "material_1".`);
    return {
      apply: true,
      sheetsMatched: sheetsToUpdate.length,
      recordsMatched: recordsToUpdate.length,
      sheetsModified,
      recordsModified
    };
  } catch (error) {
    console.error('[Migration] Failed:', error);
    process.exitCode = 1;
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('[Migration] MongoDB connection closed.');
  }
}

if (require.main === module) {
  const applyFlag = process.argv.includes('--apply');
  migrateMaterialsSupplyToMaterial1({ apply: applyFlag });
}

module.exports = { migrateMaterialsSupplyToMaterial1 };
