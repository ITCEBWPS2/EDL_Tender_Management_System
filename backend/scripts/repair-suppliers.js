/* eslint-disable no-console */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Bidder = require('../src/models/Bidder');
const {
  loadOptionalReferenceBook,
  analyzeExistingSuppliers
} = require('../src/utils/supplierRepairHelper');
const {
  normalizeSupplierName,
  cleanCompanyName,
  cleanAddress
} = require('../src/utils/supplierBookParser');

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const dryRun = !apply || args.includes('--dry-run');
  const pdfFlagIdx = args.indexOf('--pdf');
  const customPdf = pdfFlagIdx >= 0 ? args[pdfFlagIdx + 1] : undefined;

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/edl_tms';
  await mongoose.connect(mongoUri);

  try {
    const [bidders, refSuppliers] = await Promise.all([
      Bidder.find({}).sort({ name: 1 }).lean(),
      loadOptionalReferenceBook(customPdf)
    ]);

    const analysis = analyzeExistingSuppliers(bidders, refSuppliers);

    console.log('=== Supplier Repair Analysis ===');
    console.log('Mode:', dryRun ? 'DRY-RUN (no DB writes; pass --apply to apply safe fixes)' : 'APPLY');
    console.log('Reference Book entries loaded:', refSuppliers.length);
    console.log('Active DB records scanned:', analysis.totalScanned);
    console.log('Proposals total:', analysis.proposals.length);
    console.log('  - Auto-fixable (safe):', analysis.autoFixableCount);
    console.log('  - Matched from Registration Book 2026:', analysis.matchedBookCount);
    console.log('  - Needs manual review:', analysis.manualReviewCount);
    console.log('Duplicate groups detected:', analysis.duplicateGroups.length);

    console.log('\nSample repair proposals (first 15):');
    analysis.proposals.slice(0, 15).forEach((p, idx) => {
      console.log(
        `  [${idx + 1}] ${p.repairType}${p.needsManualEdit ? ' (MANUAL)' : ''} | "${p.before.name}" -> "${p.after.name}" | email="${p.after.email}" | reasons=[${p.reasons.join('; ')}]`
      );
    });

    if (analysis.duplicateGroups.length > 0) {
      console.log('\nDuplicate groups (first 10):');
      analysis.duplicateGroups.slice(0, 10).forEach((g, idx) => {
        console.log(
          `  [${idx + 1}] "${g.suggestedName}" (${g.records.length} records):`,
          g.records.map((r) => `${r.id}:"${r.name}"`).join(' | ')
        );
      });
    }

    if (!dryRun) {
      let applied = 0;
      for (const p of analysis.proposals) {
        if (p.needsManualEdit) continue;
        const doc = await Bidder.findById(p.id);
        if (!doc) continue;

        const nextName = cleanCompanyName(p.after.name);
        if (!nextName || nextName.length < 2) continue;

        doc.name = nextName;
        doc.normalizedName = normalizeSupplierName(nextName);
        doc.address = cleanAddress([p.after.address || '']);
        doc.phones = p.after.phones || [];
        doc.phone = (p.after.phones || [])[0] || '';
        doc.contact = (p.after.phones || [])[0] || '';
        doc.additionalPhones = (p.after.phones || []).slice(1);
        doc.emails = p.after.emails || [];
        doc.email = (p.after.emails || [])[0] || '';
        doc.additionalEmails = (p.after.emails || []).slice(1);
        if (p.after.fax) doc.fax = p.after.fax;
        if (Array.isArray(p.after.categories) && p.after.categories.length > 0) {
          doc.categories = p.after.categories;
        }
        if (Array.isArray(p.after.areas) && p.after.areas.length > 0) {
          doc.areas = p.after.areas;
        }
        if (p.after.source) doc.source = p.after.source;

        await doc.save();
        applied += 1;
      }
      console.log(`\nApplied ${applied} safe repair(s). ${analysis.manualReviewCount} record(s) still need manual review.`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('Repair script failed:', err);
  process.exit(1);
});
