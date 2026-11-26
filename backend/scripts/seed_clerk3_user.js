/**
 * Seed Script: Create or update test Clerk 3 user (testc3@test.com)
 *
 * Usage:
 *   node backend/scripts/seed_clerk3_user.js [password]
 * Example:
 *   node backend/scripts/seed_clerk3_user.js password123
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/user');

async function seedClerk3User() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  const plainPassword = process.argv[2] || 'password123';
  const email = 'testc3@test.com';
  const epfNumber = '50003';

  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');

    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { epf_number: epfNumber }]
    });

    if (existingUser) {
      existingUser.name = 'Clerk Three';
      existingUser.email = email.toLowerCase();
      existingUser.epf_number = epfNumber;
      existingUser.password = hashedPassword;
      existingUser.role = 'Clerk 3';
      existingUser.status = 'Active';
      await existingUser.save();
      console.log(`Updated existing user: ${email} with role 'Clerk 3' and provided password.`);
    } else {
      await User.create({
        name: 'Clerk Three',
        email: email.toLowerCase(),
        epf_number: epfNumber,
        password: hashedPassword,
        role: 'Clerk 3',
        status: 'Active'
      });
      console.log(`Created new user: ${email} with role 'Clerk 3' and provided password.`);
    }

    console.log(`--------------------------------------------------`);
    console.log(`User Ready for Login:`);
    console.log(`Name:     Clerk Three`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${plainPassword}`);
    console.log(`Role:     Clerk 3 (clerk3)`);
    console.log(`EPF:      ${epfNumber}`);
    console.log(`--------------------------------------------------`);

    await mongoose.disconnect();
    console.log('MongoDB disconnected. Done.');
    process.exit(0);
  } catch (err) {
    console.error('Error seeding Clerk 3 user:', err);
    process.exit(1);
  }
}

seedClerk3User();
