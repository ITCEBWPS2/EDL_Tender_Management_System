/**
 * Migration Script: Migrate user role 'user' / 'User' to 'procurement'
 *
 * Usage:
 *   node backend/scripts/migrate_user_to_procurement.js          # Dry run mode
 *   node backend/scripts/migrate_user_to_procurement.js --apply  # Apply migration to DB
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

async function migrate() {
  const isApply = process.argv.includes('--apply');
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';

  console.log('----------------------------------------------------');
  console.log(`Role Migration: 'user' -> 'procurement' [${isApply ? 'APPLY MODE' : 'DRY RUN MODE'}]`);
  console.log(`MongoDB URI: ${mongoUri}`);
  console.log('----------------------------------------------------');

  try {
    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;

    // 1. Check users collection
    const query = { role: { $in: ['user', 'User', 'standard user', 'Standard User'] } };
    const matchingUsers = await db.collection('users').find(query).toArray();

    console.log(`Found ${matchingUsers.length} user(s) with role 'user' / 'User':`);
    matchingUsers.forEach((u, i) => {
      console.log(`  ${i + 1}. ${u.name} (${u.email}) [EPF: ${u.epf_number}] current role: '${u.role}'`);
    });

    if (matchingUsers.length === 0) {
      console.log('\nNo users need role migration.');
    } else if (!isApply) {
      console.log('\n[DRY RUN] No changes were written to the database.');
      console.log('To apply these updates, run with the --apply flag:');
      console.log('  node backend/scripts/migrate_user_to_procurement.js --apply\n');
    } else {
      console.log('\n[APPLY] Updating user roles to "procurement"...');
      const updateResult = await db.collection('users').updateMany(query, {
        $set: { role: 'procurement', updated_at: new Date() }
      });
      console.log(`Successfully updated ${updateResult.modifiedCount} user record(s) to role 'procurement'.`);
    }

    // 2. Also check RolePermission collection
    const rpDocs = await db.collection('rolepermissions').find({ role: 'user' }).toArray();
    if (rpDocs.length > 0) {
      console.log(`\nFound RolePermission document for role 'user'.`);
      if (isApply) {
        // Upsert procurement permissions matching user permissions
        for (const rp of rpDocs) {
          await db.collection('rolepermissions').updateOne(
            { role: 'procurement' },
            { $setOnInsert: { role: 'procurement', permissions: rp.permissions, updatedAt: new Date() } },
            { upsert: true }
          );
        }
        console.log(`Ensured 'procurement' RolePermission exists.`);
      }
    }

    console.log('Migration check complete.');
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

migrate();
