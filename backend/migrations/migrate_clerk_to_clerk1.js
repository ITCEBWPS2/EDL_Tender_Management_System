/**
 * Migration Script: Migrate legacy 'Clerk' users to 'Clerk 1'
 *
 * This script is opt-in and idempotent.
 * It connects to MongoDB and converts all users whose role is 'Clerk' to 'Clerk 1'.
 *
 * Usage:
 *   node backend/migrations/migrate_clerk_to_clerk1.js
 * Or:
 *   MONGODB_URI=mongodb://127.0.0.1:27017/ceb_tms node backend/migrations/migrate_clerk_to_clerk1.js
 */

const { migrateClerkUsers } = require('../scripts/migrate_clerk_to_clerk1');

if (require.main === module) {
  migrateClerkUsers();
}

module.exports = { migrateClerkUsers };
