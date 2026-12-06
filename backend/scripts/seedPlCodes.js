require('dotenv').config();
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const PlCode = require('../src/models/PlCode');
const { normalizePlCode, formatPlCodeDisplay } = require('../src/utils/plCodeRule');

async function seedPlCodes() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required in environment');
  }

  const dataPath = path.join(__dirname, '../data/pl_codes_2026.json');
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Seed data file not found at ${dataPath}`);
  }

  const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  if (!Array.isArray(raw)) {
    throw new Error('pl_codes_2026.json must be an array');
  }

  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB. Upserting ${raw.length} PL codes...`);

  const ops = raw
    .map((row) => {
      const code = normalizePlCode(row.plCode);
      if (!code) return null;
      const display = (row.plCodeDisplay || formatPlCodeDisplay(code)).trim();
      const category = (row.category || code.charAt(0)).trim().toUpperCase();
      const priceNum =
        row.price !== undefined && row.price !== null && row.price !== ''
          ? Number(row.price)
          : null;

      return {
        updateOne: {
          filter: { plCode: code },
          update: {
            $set: {
              plCode: code,
              plCodeDisplay: display,
              category,
              description: (row.description || '').trim(),
              unit: (row.unit || '').trim(),
              price: Number.isFinite(priceNum) ? priceNum : null,
              active: row.active !== false
            }
          },
          upsert: true
        }
      };
    })
    .filter(Boolean);

  if (ops.length > 0) {
    const result = await PlCode.bulkWrite(ops, { ordered: false });
    console.log(
      `PL Code seed complete. Upserted: ${result.upsertedCount}, Modified: ${result.modifiedCount}, Matched: ${result.matchedCount}`
    );
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  seedPlCodes()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to seed PL codes:', err.message);
      process.exit(1);
    });
}

module.exports = { seedPlCodes };
