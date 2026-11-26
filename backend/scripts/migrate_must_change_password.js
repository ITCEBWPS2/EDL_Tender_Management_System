require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

const DEMO_USERS = [
  'testc1@test.com',
  'testc2@test.com',
  'testc3@test.com',
  'admin@ceb.lk',
  'superadmin@ceb.lk'
];

const DEMO_PASSWORD = 'password123';

async function runMigration() {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  console.log(`Connecting to MongoDB at: ${mongoUri}`);

  try {
    await mongoose.connect(mongoUri, { autoIndex: true });
    console.log('Connected to MongoDB.');

    // Step 1: Default all other users to must_change_password = false so they are not locked out unexpectedly
    const otherUpdate = await User.updateMany(
      { email: { $nin: DEMO_USERS } },
      { $set: { must_change_password: false } }
    );
    console.log(`Set must_change_password = false for ${otherUpdate.modifiedCount} existing non-demo user(s).`);

    // Step 2: Set must_change_password = true and ensure demo password for targeted demo users
    const hashedDemoPassword = await bcrypt.hash(DEMO_PASSWORD, 10);

    for (const email of DEMO_USERS) {
      const user = await User.findOne({ email });
      if (user) {
        user.password = hashedDemoPassword;
        user.must_change_password = true;
        user.password_changed_at = null;
        await user.save();
        console.log(`Updated demo user: ${email} (mustChangePassword = true, password reset to '${DEMO_PASSWORD}')`);
      } else {
        console.log(`Demo user ${email} not found in database; will be seeded with mustChangePassword = true if seeded.`);
      }
    }

    console.log('Migration completed successfully.');
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

runMigration();
