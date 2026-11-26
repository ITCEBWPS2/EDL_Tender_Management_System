/**
 * Upsert bec_emails permissions across all RolePermission documents.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const RolePermission = require('../src/models/RolePermission');
const { DEFAULTS } = require('../src/config/accessRightsDefaults');

async function run() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_wps2_tms';
  console.log('Connecting to', uri);
  await mongoose.connect(uri);

  for (const [role, rights] of Object.entries(DEFAULTS)) {
    const becRights = rights.bec_emails || { add: false, view: false, edit: false, delete: false };
    const res = await RolePermission.updateOne(
      { role },
      {
        $set: {
          'permissions.bec_emails': becRights
        }
      },
      { upsert: false }
    );
    console.log(`Updated role ${role}: matched ${res.matchedCount}, modified ${res.modifiedCount}`);
  }

  // Also ensure super_admin has full rights
  const superRes = await RolePermission.updateOne(
    { role: 'super_admin' },
    {
      $set: {
        'permissions.bec_emails': { add: true, view: true, edit: true, delete: true }
      }
    }
  );
  console.log(`Updated super_admin: matched ${superRes.matchedCount}, modified ${superRes.modifiedCount}`);

  await mongoose.disconnect();
  console.log('Done!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
