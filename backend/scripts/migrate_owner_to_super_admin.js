require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const AuditLog = require('../src/utils/auditLogger');

async function migrateOwnerToSuperAdmin() {
  const emailArg = process.argv[2] || 'owner@ceb.lk';
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';

  console.log(`[Migration] Connecting to MongoDB: ${mongoUri}`);
  try {
    await mongoose.connect(mongoUri);
    console.log('[Migration] Connected to MongoDB.');

    const normalizedEmail = String(emailArg).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      console.error(`[Migration] User not found with email: ${normalizedEmail}`);
      console.log('Usage: node scripts/migrate_owner_to_super_admin.js <user-email>');
      process.exit(1);
    }

    const prevRole = user.role;
    user.role = 'super_admin';
    user.status = 'Active';
    await user.save();

    console.log(`[Migration] Successfully promoted user '${user.email}' from '${prevRole}' to 'super_admin' (Active).`);

    await AuditLog.create({
      user: 'SystemMigration',
      type: 'update:user_role',
      message: `System promoted user ${user.email} from ${prevRole} to super_admin`
    }).catch(err => console.error('AuditLog error:', err));

  } catch (err) {
    console.error('[Migration] Failed to migrate user:', err);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('[Migration] Connection closed.');
  }
}

migrateOwnerToSuperAdmin();
