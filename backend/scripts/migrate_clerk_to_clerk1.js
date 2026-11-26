/**
 * Migration Script: Migrate legacy 'Clerk' users to 'Clerk 1'
 *
 * This script is opt-in and idempotent.
 * It connects to MongoDB and converts all users whose role is 'Clerk' to 'Clerk 1'.
 *
 * Usage:
 *   node backend/scripts/migrate_clerk_to_clerk1.js
 * Or:
 *   MONGODB_URI=mongodb://127.0.0.1:27017/ceb_tms node backend/scripts/migrate_clerk_to_clerk1.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

async function migrateClerkUsers() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');

    // Count legacy Clerk users
    const count = await User.countDocuments({ role: 'Clerk' });
    console.log(`Found ${count} user(s) with role 'Clerk'.`);

    if (count === 0) {
      console.log('No users to migrate. All clerk users are already upgraded or none exist.');
    } else {
      const result = await User.updateMany(
        { role: 'Clerk' },
        { $set: { role: 'Clerk 1' } }
      );
      console.log(`Successfully migrated ${result.modifiedCount} user(s) to 'Clerk 1'.`);
    }
  } catch (error) {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  }
}

if (require.main === module) {
  migrateClerkUsers();
}

module.exports = { migrateClerkUsers };
