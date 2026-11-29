require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const OpeningSheet = require('../src/models/TenderOpeningSheet');
const Bidder = require('../src/models/Bidder');

const args = process.argv.slice(2);
const applyChanges = args.includes('--apply');

const extractRawBidderText = (bidder) => {
  if (!bidder || typeof bidder !== 'object') return '';
  const candidates = [
    bidder.nameAddressText,
    bidder.bidderNameAddress,
    bidder.nameAndAddress,
    bidder.name,
    bidder.values && bidder.values.col_0
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim();
    }
  }
  return '';
};

const splitNameAndAddress = (rawText) => {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { name: '', address: '' };
  if (lines.length === 1) {
    // If comma-separated with multiple parts, keep first part as name and rest as address?
    // Keep single line as name so we don't accidentally split company names like "ABC (Pvt) Ltd"
    return { name: lines[0], address: '' };
  }
  return {
    name: lines[0],
    address: lines.slice(1).join('\n')
  };
};

async function main() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGO_URI / MONGODB_URI is not set in backend/.env');
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB (${applyChanges ? 'APPLY' : 'DRY-RUN'} mode)`);

  const sheets = await OpeningSheet.find({}, { bidders: 1, templateType: 1 }).lean();
  const existingBidders = await Bidder.find({}, { searchKey: 1, name: 1, address: 1 }).lean();
  const existingKeys = new Set(
    existingBidders
      .map((b) => b.searchKey || Bidder.buildSearchKey(b.name, b.address))
      .filter(Boolean)
  );

  let totalRows = 0;
  let skippedEmpty = 0;
  let skippedExisting = 0;
  const toInsertMap = new Map();

  for (const sheet of sheets) {
    const bidders = Array.isArray(sheet.bidders) ? sheet.bidders : [];
    for (const row of bidders) {
      totalRows += 1;
      const raw = extractRawBidderText(row);
      if (!raw) {
        skippedEmpty += 1;
        continue;
      }
      const { name, address } = splitNameAndAddress(raw);
      if (!name) {
        skippedEmpty += 1;
        continue;
      }
      const key = Bidder.buildSearchKey(name, address);
      if (!key) {
        skippedEmpty += 1;
        continue;
      }
      if (existingKeys.has(key) || toInsertMap.has(key)) {
        skippedExisting += 1;
        continue;
      }
      toInsertMap.set(key, {
        name,
        address,
        searchKey: key,
        isImported: true,
        isActive: true
      });
    }
  }

  const toInsert = Array.from(toInsertMap.values());
  console.log('--- Summary ---');
  console.log(`Opening sheets scanned: ${sheets.length}`);
  console.log(`Total bidder rows:      ${totalRows}`);
  console.log(`Empty/blank rows:       ${skippedEmpty}`);
  console.log(`Already in directory:   ${skippedExisting}`);
  console.log(`New unique bidders:     ${toInsert.length}`);

  if (toInsert.length > 0) {
    console.log('Sample new bidders (up to 10):');
    toInsert.slice(0, 10).forEach((b, idx) => {
      console.log(`  ${idx + 1}. ${b.name}${b.address ? ` | ${b.address.replace(/\n/g, ', ')}` : ''}`);
    });
  }

  if (applyChanges && toInsert.length > 0) {
    const result = await Bidder.insertMany(toInsert, { ordered: false });
    console.log(`Inserted ${result.length} bidders into directory.`);
  } else if (!applyChanges) {
    console.log('Dry-run complete. Re-run with --apply to insert.');
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
