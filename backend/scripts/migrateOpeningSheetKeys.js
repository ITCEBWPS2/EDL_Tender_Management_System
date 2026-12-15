/**
 * Migration Script: Normalize opening_sheet_type / sheet_type values to canonical keys
 *
 * Idempotent and DRY-RUN BY DEFAULT (no DB writes unless --apply is passed).
 * Scans:
 *   1. Record documents where opening_sheet_type stores label-style/legacy strings (e.g. "Canteen",
 *      "Canteen Services", "Civil", "Materials", "materials_supply") or empty opening_sheet_type
 *      that resolves via opening_sheet_category_id / category.
 *   2. TenderOpeningSheet documents where sheet_type stores legacy/alias strings.
 *
 * Usage:
 *   Dry-run (default, safe):
 *     node backend/scripts/migrateOpeningSheetKeys.js
 *   Apply migration:
 *     node backend/scripts/migrateOpeningSheetKeys.js --apply
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Record = require('../src/models/Record');
const TenderOpeningSheet = require('../src/models/TenderOpeningSheet');
const Category = require('../src/models/Category');
const openingConfig = require('../src/config/openingSheetConfig');

async function migrateOpeningSheetKeys({ apply = false } = {}) {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log(`[Migration] Mode: ${apply ? 'APPLY (writes enabled)' : 'DRY-RUN (read-only preview)'}`);
  console.log(`[Migration] Connecting to MongoDB...`);

  try {
    await mongoose.connect(mongoUri);
    console.log('[Migration] Connected to MongoDB successfully.');

    const categories = await Category.find({}, { _id: 1, name: 1 }).lean();
    const catNameById = new Map(categories.map((c) => [String(c._id), String(c.name || '').trim()]));

    const allRecords = await Record.find(
      {},
      {
        _id: 1,
        tender_number: 1,
        category: 1,
        opening_sheet_category_id: 1,
        opening_sheet_type: 1,
        opening_sheet_type_source: 1
      }
    ).lean();

    const recordUpdates = [];
    for (const rec of allRecords) {
      const currentType = String(rec.opening_sheet_type || '').trim();
      let nextType = '';

      if (currentType) {
        const normalized = openingConfig.normalizeSheetType(currentType);
        const entry = openingConfig.getRegistryEntry(normalized);
        if (entry && normalized !== currentType) {
          nextType = entry.key;
        }
      } else {
        const catId = String(rec.opening_sheet_category_id || '').trim();
        const catName = (catId && catNameById.get(catId)) || String(rec.category || '').trim();
        if (catName) {
          const resolved = openingConfig.resolveCategoryToSheetType(catName);
          if (resolved) {
            nextType = resolved;
          }
        }
      }

      if (nextType && nextType !== currentType) {
        recordUpdates.push({
          _id: rec._id,
          tenderNumber: rec.tender_number || 'N/A',
          from: currentType || `(empty; category="${rec.category || ''}")`,
          to: nextType,
          setSourceAuto: !rec.opening_sheet_type_source
        });
      }
    }

    const allSheets = await TenderOpeningSheet.find(
      {},
      { _id: 1, tender_id: 1, tender_number: 1, sheet_type: 1 }
    ).lean();

    const sheetUpdates = [];
    for (const sheet of allSheets) {
      const currentType = String(sheet.sheet_type || '').trim();
      if (!currentType) continue;
      const normalized = openingConfig.normalizeSheetType(currentType);
      if (normalized && openingConfig.hasOpeningSheetTemplate(normalized) && normalized !== currentType) {
        sheetUpdates.push({
          _id: sheet._id,
          tenderNumber: sheet.tender_number || String(sheet.tender_id || ''),
          from: currentType,
          to: normalized
        });
      }
    }

    console.log(`[Migration] Records requiring update: ${recordUpdates.length}`);
    recordUpdates.forEach((u) => {
      console.log(`  - Record ${u._id} (tender: ${u.tenderNumber}): ${u.from} -> "${u.to}"`);
    });

    console.log(`[Migration] TenderOpeningSheet docs requiring update: ${sheetUpdates.length}`);
    sheetUpdates.forEach((u) => {
      console.log(`  - Sheet ${u._id} (tender: ${u.tenderNumber}): "${u.from}" -> "${u.to}"`);
    });

    if (!apply) {
      console.log('[Migration] Dry-run complete. Re-run with --apply to commit updates.');
      return {
        apply: false,
        recordsMatched: recordUpdates.length,
        sheetsMatched: sheetUpdates.length,
        recordsModified: 0,
        sheetsModified: 0
      };
    }

    let recordsModified = 0;
    for (const u of recordUpdates) {
      const setObj = { opening_sheet_type: u.to };
      if (u.setSourceAuto) {
        setObj.opening_sheet_type_source = 'auto';
      }
      const res = await Record.updateOne({ _id: u._id }, { $set: setObj });
      recordsModified += res.modifiedCount || 0;
    }

    let sheetsModified = 0;
    for (const u of sheetUpdates) {
      const res = await TenderOpeningSheet.updateOne({ _id: u._id }, { $set: { sheet_type: u.to } });
      sheetsModified += res.modifiedCount || 0;
    }

    console.log(`[Migration] Applied: ${recordsModified} Record(s) and ${sheetsModified} TenderOpeningSheet(s) updated.`);
    return {
      apply: true,
      recordsMatched: recordUpdates.length,
      sheetsMatched: sheetUpdates.length,
      recordsModified,
      sheetsModified
    };
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

if (require.main === module) {
  const apply = process.argv.includes('--apply');
  migrateOpeningSheetKeys({ apply })
    .then((summary) => {
      console.log('[Migration] Summary:', JSON.stringify(summary));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Migration] Failed:', err);
      process.exit(1);
    });
}

module.exports = { migrateOpeningSheetKeys };
