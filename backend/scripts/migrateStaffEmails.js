/**
 * One-time Migration & Health Report Script for Staff Emails
 *
 * Usage:
 *   node backend/scripts/migrateStaffEmails.js [--dry-run] [--fix]
 *
 * Actions:
 *   - Normalizes existing staff emails (trim, lowercase)
 *   - Links staff to system users if user.email matches staff.email
 *   - Reports staff whose email is missing, invalid, or non-EDL
 *   - In --dry-run mode (default), changes are printed without modifying the database.
 *   - In --fix mode, normalized emails and userId links are persisted.
 */

const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../../.env') });

const Staff = require('../src/models/Staff');
const User = require('../src/models/user');
const { validateEdlEmail, getEdlDomain } = require('../src/utils/edlEmailHelper');

async function runMigration() {
  const isFix = process.argv.includes('--fix');
  const isDryRun = !isFix || process.argv.includes('--dry-run');

  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ceb_tms';
  const edlDomain = getEdlDomain();

  console.log('======================================================================');
  console.log(` STAFF EMAIL AUDIT & NORMALIZATION SCRIPT`);
  console.log(` Mode: ${isDryRun ? 'DRY-RUN (no changes will be made)' : 'FIX (applying updates)'}`);
  console.log(` Configured EDL Domain: @${edlDomain}`);
  console.log(` Database: ${mongoUri}`);
  console.log('======================================================================\n');

  await mongoose.connect(mongoUri);

  const staffList = await Staff.find({});
  const users = await User.find({});
  const userByEmail = new Map();
  for (const u of users) {
    if (u.email) {
      userByEmail.set(u.email.toLowerCase().trim(), u);
    }
  }

  const report = {
    totalStaff: staffList.length,
    validEdl: 0,
    missingEmail: 0,
    nonEdlDomain: 0,
    invalidFormat: 0,
    toNormalize: 0,
    linkedToUser: 0,
    issues: []
  };

  const updatesToApply = [];

  for (const s of staffList) {
    const rawEmail = s.email;
    const name = s.name;

    if (!rawEmail || !rawEmail.trim()) {
      report.missingEmail++;
      report.issues.push({ id: s._id, name, issue: 'Missing email', email: '—' });
      continue;
    }

    const trimmed = rawEmail.trim().toLowerCase();
    const needsNormalization = rawEmail !== trimmed;
    if (needsNormalization) {
      report.toNormalize++;
    }

    const validation = validateEdlEmail(trimmed, { requireEdlDomain: true });

    if (!validation.valid) {
      if (!validation.isEdlDomain && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        report.nonEdlDomain++;
        report.issues.push({ id: s._id, name, issue: `Non-EDL domain (@${trimmed.split('@')[1]})`, email: trimmed });
      } else {
        report.invalidFormat++;
        report.issues.push({ id: s._id, name, issue: 'Invalid email syntax', email: trimmed });
      }
    } else {
      report.validEdl++;
    }

    // Check user linkage
    const matchedUser = userByEmail.get(trimmed);
    const shouldLinkUser = matchedUser && (!s.userId || s.userId.toString() !== matchedUser._id.toString());
    if (shouldLinkUser) {
      report.linkedToUser++;
    }

    if (needsNormalization || shouldLinkUser) {
      updatesToApply.push({
        id: s._id,
        email: trimmed,
        userId: matchedUser ? matchedUser._id : s.userId
      });
    }
  }

  console.log('AUDIT SUMMARY:');
  console.log(`  Total Staff Members : ${report.totalStaff}`);
  console.log(`  Valid EDL Emails    : ${report.validEdl}`);
  console.log(`  Missing Emails      : ${report.missingEmail}`);
  console.log(`  Non-EDL Domain      : ${report.nonEdlDomain}`);
  console.log(`  Invalid Format      : ${report.invalidFormat}`);
  console.log(`  Needs Normalization : ${report.toNormalize}`);
  console.log(`  Can Link to User    : ${report.linkedToUser}\n`);

  if (report.issues.length > 0) {
    console.log('ATTENTION REQUIRED ON EXISTING STAFF RECORDS:');
    report.issues.forEach((iss, idx) => {
      console.log(`  ${idx + 1}. [${iss.issue}] ${iss.name} -> "${iss.email}" (ID: ${iss.id})`);
    });
    console.log('');
  }

  if (isFix && updatesToApply.length > 0) {
    console.log(`Applying updates to ${updatesToApply.length} staff records...`);
    for (const u of updatesToApply) {
      await Staff.findByIdAndUpdate(u.id, {
        email: u.email,
        ...(u.userId ? { userId: u.userId } : {})
      });
    }
    console.log('✅ Updates successfully applied.');
  } else if (isDryRun && updatesToApply.length > 0) {
    console.log(`ℹ️ [Dry Run] ${updatesToApply.length} records would be normalized/linked. Run with --fix to apply changes.`);
  } else {
    console.log('✅ No email casing/trim changes required.');
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  runMigration().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}

module.exports = { runMigration };
