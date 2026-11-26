require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

const defaultUsers = [
  {
    name: 'Super Administrator',
    email: 'superadmin@test.com',
    epf_number: '10000',
    password: 'password123',
    role: 'super_admin',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'Administrator',
    email: 'admin@test.com',
    epf_number: '10001',
    password: 'password123',
    role: 'admin',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'CE COM Officer',
    email: 'cecom@test.com',
    epf_number: '30001',
    password: 'password123',
    role: 'ce_com',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'Clerk One',
    email: 'testc1@test.com',
    epf_number: '50001',
    password: 'password123',
    role: 'clerk1',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'Clerk Two',
    email: 'testc2@test.com',
    epf_number: '50002',
    password: 'password123',
    role: 'clerk2',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'Clerk Three',
    email: 'testc3@test.com',
    epf_number: '50003',
    password: 'password123',
    role: 'clerk3',
    status: 'Active',
    must_change_password: true
  },
  {
    name: 'Standard User',
    email: 'user@test.com',
    epf_number: '40001',
    password: 'password123',
    role: 'user',
    status: 'Active',
    must_change_password: true
  }
];

async function seedUsers() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    for (const u of defaultUsers) {
      const hashedPassword = await bcrypt.hash(u.password, 10);
      const existing = await User.findOne({
        $or: [{ email: u.email.toLowerCase() }, { epf_number: u.epf_number }]
      });

      if (existing) {
        existing.name = u.name;
        existing.email = u.email.toLowerCase();
        existing.epf_number = u.epf_number;
        existing.password = hashedPassword;
        existing.role = u.role;
        existing.status = u.status;
        existing.must_change_password = true;
        await existing.save();
        console.log(`Updated user: ${u.email} (${u.role})`);
      } else {
        await User.create({
          name: u.name,
          email: u.email.toLowerCase(),
          epf_number: u.epf_number,
          password: hashedPassword,
          role: u.role,
          status: u.status,
          must_change_password: true
        });
        console.log(`Created user: ${u.email} (${u.role})`);
      }
    }

    console.log('User seeding finished.');
  } catch (err) {
    console.error('Error seeding users:', err);
  } finally {
    await mongoose.connection.close();
  }
}

seedUsers();
