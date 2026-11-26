/**
 * Password Reset Utility for Seeded Demo Accounts.
 *
 * This script resets the passwords of default seeded demo users
 * (testc1, testc2, testc3, admin, superadmin, cecom, user @test.com)
 * to valid temporary passwords matching complexity requirements
 * (8+ chars, upper, lower, number, special char).
 * It also clears failed login lockouts and ensures status is 'Active'.
 *
 * Usage:
 *   node backend/scripts/reset-demo-passwords.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

const DEMO_USERS_CONFIG = [
  { email: 'superadmin@test.com', epf: '10000', role: 'super_admin', newPass: 'SuperAdmin@2026!' },
  { email: 'admin@test.com',      epf: '10001', role: 'admin',       newPass: 'Admin@2026!' },
  { email: 'cecom@test.com',      epf: '30001', role: 'ce_com',      newPass: 'Cecom@2026!' },
  { email: 'testc1@test.com',     epf: '50001', role: 'clerk1',      newPass: 'Clerk1@2026!' },
  { email: 'testc2@test.com',     epf: '50002', role: 'clerk2',      newPass: 'Clerk2@2026!' },
  { email: 'testc3@test.com',     epf: '50003', role: 'clerk3',      newPass: 'Clerk3@2026!' },
  { email: 'user@test.com',       epf: '40001', role: 'user',        newPass: 'User@2026!' }
];

async function run() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log('='.repeat(70));
  console.log(' DEMO USERS PASSWORD RESET & ACCESS RESTORATION');
  console.log('='.repeat(70));
  console.log(`Connecting to MongoDB: ${mongoUri.replace(/:([^:@]+)@/, ':****@')}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('MongoDB connected successfully.\n');

    const outputRows = [];

    for (const item of DEMO_USERS_CONFIG) {
      const hashedPassword = await bcrypt.hash(item.newPass, 10);
      let user = await User.findOne({
        $or: [
          { email: item.email.toLowerCase() },
          { epf_number: item.epf }
        ]
      });

      if (user) {
        user.password = hashedPassword;
        user.status = 'Active';
        user.role = item.role;
        user.must_change_password = false;
        user.password_changed_at = new Date();
        user.passwordResetTokenHash = null;
        user.passwordResetExpires = null;
        await user.save();
      } else {
        user = await User.create({
          name: item.role.toUpperCase(),
          email: item.email.toLowerCase(),
          epf_number: item.epf,
          password: hashedPassword,
          role: item.role,
          status: 'Active',
          must_change_password: false,
          password_changed_at: new Date()
        });
      }

      outputRows.push({
        Role: item.role,
        Email: item.email,
        EPF: item.epf,
        'Temporary Password': item.newPass,
        Status: 'Active'
      });
    }

    console.log('Demo accounts updated successfully! Credentials summary:\n');
    console.table(outputRows);
    console.log('\nYou can now log in using either Email or EPF Number with the passwords above.');
  } catch (err) {
    console.error('Error resetting demo passwords:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

run();
