/**
 * Seed Script: Create or update test Clerk 2 user (testc2@test.com)
 *
 * Usage:
 *   node backend/scripts/seed_clerk2_user.js [password]
 * Example:
 *   node backend/scripts/seed_clerk2_user.js password123
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

async function seedClerk2User() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  const plainPassword = process.argv[2] || 'password123';
  const email = 'testc2@test.com';
  const epfNumber = '50002';

  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');

    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { epf_number: epfNumber }]
    });

    if (existingUser) {
      existingUser.name = 'Clerk Two';
      existingUser.email = email.toLowerCase();
      existingUser.epf_number = epfNumber;
      existingUser.password = hashedPassword;
      existingUser.role = 'Clerk 2';
      existingUser.status = 'Active';
      await existingUser.save();
      console.log(`Updated existing user: ${email} with role 'Clerk 2' and provided password.`);
    } else {
      await User.create({
        name: 'Clerk Two',
        email: email.toLowerCase(),
        epf_number: epfNumber,
        password: hashedPassword,
        role: 'Clerk 2',
        status: 'Active'
      });
      console.log(`Created new user: ${email} with role 'Clerk 2' and provided password.`);
    }

    console.log(`--------------------------------------------------`);
    console.log(`User Ready for Login:`);
    console.log(`Name:     Clerk Two`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${plainPassword}`);
    console.log(`Role:     Clerk 2 (clerk2)`);
    console.log(`EPF:      ${epfNumber}`);
    console.log(`--------------------------------------------------`);
  } catch (err) {
    console.error('Error seeding Clerk 2 user:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

seedClerk2User();
