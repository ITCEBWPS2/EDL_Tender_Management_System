/**
 * Seed Script: Create or update test Clerk 1 user (testc1@test.com)
 *
 * Usage:
 *   node backend/scripts/seed_clerk1_user.js [password]
 * Example:
 *   node backend/scripts/seed_clerk1_user.js password123
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

async function seedClerk1User() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  const plainPassword = process.argv[2] || 'password123';
  const email = 'testc1@test.com';
  const epfNumber = '50001';

  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');

    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { epf_number: epfNumber }]
    });

    if (existingUser) {
      existingUser.name = 'Test Clerk 1';
      existingUser.email = email.toLowerCase();
      existingUser.epf_number = epfNumber;
      existingUser.password = hashedPassword;
      existingUser.role = 'Clerk 1';
      existingUser.status = 'Active';
      await existingUser.save();
      console.log(`Updated existing user: ${email} with role 'Clerk 1' and provided password.`);
    } else {
      await User.create({
        name: 'Test Clerk 1',
        email: email.toLowerCase(),
        epf_number: epfNumber,
        password: hashedPassword,
        role: 'Clerk 1',
        status: 'Active'
      });
      console.log(`Created new user: ${email} with role 'Clerk 1' and provided password.`);
    }

    console.log(`--------------------------------------------------`);
    console.log(`User Ready for Login:`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${plainPassword}`);
    console.log(`Role:     Clerk 1`);
    console.log(`EPF:      ${epfNumber}`);
    console.log(`--------------------------------------------------`);
  } catch (err) {
    console.error('Failed to seed user:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  }
}

if (require.main === module) {
  seedClerk1User();
}

module.exports = { seedClerk1User };
