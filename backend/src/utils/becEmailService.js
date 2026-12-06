const Staff = require('../models/Staff');
const User = require('../models/user');
const EmailLog = require('../models/EmailLog');
const AuditLog = require('./auditLogger');
const { sendMail, getEffectiveSmtpConfig } = require('../services/mailService');
const { sendNotification } = require('./notificationHelper');
const { validateEdlEmail, getEdlDomain } = require('./edlEmailHelper');
const { renderBecEmail } = require('../templates/becAppointment');

/**
 * Escapes HTML characters to prevent XSS / HTML injection in email templates.
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Looks up a staff member or user by name or ObjectId to obtain email, designation, and IDs.
 * Returns { name, email, designation, userId, staffId }
 */
async function lookupMemberContact(nameOrStaffId) {
  if (!nameOrStaffId) {
    return { name: '', email: '', designation: '', userId: null, staffId: null };
  }

  let staff = null;
  let clean = '';

  // Check if nameOrStaffId is a valid Mongo ObjectId or populated object
  if (typeof nameOrStaffId === 'object' && nameOrStaffId._id) {
    staff = await Staff.findById(nameOrStaffId._id);
    clean = staff ? staff.name : (nameOrStaffId.name || '');
  } else if (typeof nameOrStaffId === 'string' && /^[0-9a-fA-F]{24}$/.test(nameOrStaffId.trim())) {
    staff = await Staff.findById(nameOrStaffId.trim());
    if (staff) clean = staff.name;
  }

  if (!staff) {
    clean = String(nameOrStaffId).trim();
    if (!clean) return { name: '', email: '', designation: '', userId: null, staffId: null };

    const nameRegex = new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

    // Check Staff collection (exact match first)
    staff = await Staff.findOne({ name: nameRegex });
    if (!staff) {
      // Fallback 1: match all significant words joined with .*
      const stripped = clean.replace(/^(mr|mrs|ms|miss|eng|dr|prof)\.?\s*/i, '').trim();
      const words = stripped.split(/[\s.]+/).filter(w => w.length >= 2);
      if (words.length > 0) {
        const pattern = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
        staff = await Staff.findOne({ name: new RegExp(pattern, 'i') });
      }

      // Fallback 2: match individual words (>= 4 chars) to tolerate spelling variations
      if (!staff && words.length > 0) {
        const significantWords = words.filter(w => w.length >= 4);
        for (const w of significantWords) {
          const matched = await Staff.find({ name: new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
          const withEmail = matched.find(m => m.email && m.email.trim());
          if (withEmail) {
            staff = withEmail;
            break;
          } else if (matched.length === 1) {
            staff = matched[0];
            break;
          }
        }
      }
    }
  }

  let email = (staff && staff.email && staff.email.trim()) ? staff.email.trim() : '';
  const designation = (staff && staff.designation) ? staff.designation.trim() : '';
  const staffId = staff ? staff._id : null;

  const nameRegex = clean ? new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') : null;

  // Check User collection to see if user has a system login account
  const user = await User.findOne({
    $or: [
      ...(nameRegex ? [{ name: nameRegex }] : []),
      ...(email ? [{ email: email.toLowerCase() }] : [])
    ]
  });

  if (!email && user && user.email) {
    email = user.email.trim();
  }

  return {
    name: clean || staff?.name || '',
    email: email || '',
    designation: designation || (user?.role || ''),
    userId: user ? user._id : null,
    staffId
  };
}

/**
 * Generates a deterministic idempotency key for an appointment email attempt.
 * key = tender + staff + role + committee version
 */
function buildIdempotencyKey(tenderId, staffIdentifier, role, committeeVersion = 'v1') {
  return `${String(tenderId)}_${String(staffIdentifier || 'unknown')}_${String(role).toLowerCase()}_${String(committeeVersion)}`;
}

/**
 * Core appointment email templates and dispatcher.
 *
 * Rules:
 * - A1. Trigger: when a BEC committee is saved on a tender (Clerk 1 Add/Edit Tender, Section 3),
 *       automatically send one email each to Chairman, Member 1, Member 2 and Member 3 (if selected).
 *       Save the tender first, send afterwards; sending must never block or fail the save.
 *       On edit, send only to newly added/changed members. Disable Save/Submit while submitting
 *       and make the backend idempotent so double clicks never send duplicates.
 * - A2. Addressing:
 *       - Chairman: To = chairman. Role text "Chairman".
 *       - Member 1 / 2 / 3: To = that member, CC = the Chairman. Role text "Member 1" / "Member 2" / "Member 3".
 *       - Never put other members in To/CC. Members must not see each other's email addresses (names only in body).
 *       - Skip empty Member 3. Staff without a valid email: record "Skipped: no email on staff record"
 *         (not an SMTP failure) with an "Add email" shortcut. If Chairman has no valid email, send members without CC.
 *       - Reply-To = logged-in clerk's email. From = system sender from settings.
 * - A3. Subject: "BEC Appointment - Tender {{tender_no}}"
 * - A4. Body: Plain-text style layout + matching HTML using renderBecEmail(data).
 * - A5. History + resend: store attempt (tenderId, staffId, role, to, cc, subject, status Sent/Failed/Skipped,
 *       shortError, fullError, messageId, mode, attempts, dispatchedBy, createdAt).
 */
async function sendBecCommitteeEmails(tender, committee, options = {}) {
  const sentByUser = options.sentByUser || {};
  const clerkName = sentByUser.name || 'Clerk 1 (Procurement)';
  const clerkEmail = sentByUser.email || '';
  const clerkDesignation = sentByUser.designation || 'Clerk 1 (Procurement)';
  const clerkPhone = sentByUser.phone || '';
  const tenderNumber = tender.tenderNumber || tender.tender_number || 'Tender';
  const description = tender.description || 'No description provided';
  const tenderId = tender._id || tender.id;

  const smtpConfig = await getEffectiveSmtpConfig();
  const allowedDomain = smtpConfig.allowedDomain || getEdlDomain();
  const enforceDomain = smtpConfig.enforceDomain !== undefined ? smtpConfig.enforceDomain : true;

  // Committee version for idempotency tracking
  const committeeVersion = options.committeeVersion || tender.committee_version || 'v1';

  // Filter which members to send to (if options.onlySlots provided)
  const onlySlots = options.onlySlots ? new Set(options.onlySlots.map(s => s.toLowerCase())) : null;

  // Member names & Section 4 structured slots
  const becSlots = committee.becSlots || tender.bec || {};
  const chairmanName = (committee.chairman || becSlots?.chairman?.name || tender.tec_chairman || '').trim();
  const member1Name = (committee.member1 || becSlots?.member1?.name || tender.tec_member1 || '').trim();
  const member2Name = (committee.member2 || becSlots?.member2?.name || tender.tec_member2 || '').trim();
  const member3Name = (committee.member3 || becSlots?.member3?.name || tender.tec_member3 || '').trim();

  // Look up contacts (prefer Section 4 staffId/email when present)
  const resolveSlotContact = async (name, slot) => {
    const lookupKey = (slot?.staffId && /^[0-9a-fA-F]{24}$/.test(String(slot.staffId).trim()))
      ? String(slot.staffId).trim()
      : name;
    const contact = await lookupMemberContact(lookupKey);
    return {
      ...contact,
      name: name || slot?.name || contact.name,
      email: (contact.email || slot?.email || '').trim(),
      designation: (slot?.designation || contact.designation || '').trim(),
      staffId: contact.staffId || (slot?.staffId || null)
    };
  };

  const chairmanContact = await resolveSlotContact(chairmanName, becSlots?.chairman);
  const member1Contact = await resolveSlotContact(member1Name, becSlots?.member1);
  const member2Contact = await resolveSlotContact(member2Name, becSlots?.member2);
  const member3Contact = member3Name ? await resolveSlotContact(member3Name, becSlots?.member3) : null;

  // Chairman's email for CC
  const chairmanEmailValidation = validateEdlEmail(chairmanContact.email, {
    requireEdlDomain: enforceDomain,
    customDomain: allowedDomain
  });
  const isChairmanEmailValid = chairmanEmailValidation.valid;
  const chairmanEmail = isChairmanEmailValid ? chairmanContact.email.trim() : '';

  if (chairmanContact.email && !isChairmanEmailValid) {
    console.warn(`[BEC Email] Chairman email '${chairmanContact.email}' is invalid or not in domain @${allowedDomain}. Members will be sent without CC.`);
  }

  // Active slots
  const allSlots = [
    { ...chairmanContact, slotKey: 'chairman', displayRole: 'Chairman', isChairman: true },
    ...(member1Name ? [{ ...member1Contact, slotKey: 'member1', displayRole: 'Member 1', isChairman: false }] : []),
    ...(member2Name ? [{ ...member2Contact, slotKey: 'member2', displayRole: 'Member 2', isChairman: false }] : []),
    ...(member3Name && member3Contact ? [{ ...member3Contact, slotKey: 'member3', displayRole: 'Member 3', isChairman: false }] : [])
  ].filter(r => r.name);

  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const results = [];

  // Filter slots if only specific slots requested (e.g. on edit)
  const recipientsToProcess = onlySlots
    ? allSlots.filter(s => onlySlots.has(s.slotKey.toLowerCase()))
    : allSlots;

  for (const recipient of recipientsToProcess) {
    const roleForDb = recipient.displayRole;
    const staffId = recipient.staffId || null;
    const staffIdentifier = staffId ? staffId.toString() : recipient.name;

    // Idempotency check: prevent duplicate sends within the same version if already sent recently
    const idempotencyKey = buildIdempotencyKey(tenderId, staffIdentifier, recipient.slotKey, committeeVersion);

    // If options.forceResend is not true, check if this exact member already received the email
    if (!options.forceResend) {
      const existingSuccess = await EmailLog.findOne({
        tenderId,
        $or: [
          { idempotencyKey },
          {
            role: roleForDb,
            recipientName: recipient.name,
            status: { $in: ['sent', 'Sent'] }
          }
        ]
      }).sort({ createdAt: -1 });

      if (existingSuccess) {
        console.log(`[BEC Email] Idempotent skip: Email already sent to ${recipient.name} (${roleForDb}) for tender ${tenderNumber}.`);
        skippedCount++;
        results.push(existingSuccess);
        continue;
      }
    }

    // Render email using template
    const rendered = renderBecEmail({
      member_name: recipient.name,
      role: recipient.displayRole,
      tender_no: tenderNumber,
      tender_for: description,
      chairman_name: chairmanName,
      member1_name: member1Name,
      member2_name: member2Name,
      member3_name: member3Name || '',
      clerk_name: clerkName,
      clerk_designation: clerkDesignation,
      clerk_email: clerkEmail,
      clerk_phone: clerkPhone
    });

    // Check if recipient has a valid email address
    if (!recipient.email || !recipient.email.trim()) {
      skippedCount++;
      const shortErr = 'Skipped: no email on staff record';
      const logEntry = {
        tenderId,
        tenderNumber,
        recipientStaffId: staffId,
        staffId,
        idempotencyKey,
        type: 'BEC_APPOINTMENT',
        recipientName: recipient.name,
        recipientEmail: '',
        to: '',
        cc: '',
        subject: rendered.subject,
        role: roleForDb,
        status: 'skipped',
        shortError: shortErr,
        fullError: 'Staff record does not have an email address configured. Click "Add email" to update.',
        error: shortErr,
        mode: smtpConfig.mailMode || 'redirect',
        attempts: 1,
        dispatchedBy: clerkEmail || clerkName,
        sentBy: clerkEmail || clerkName,
        createdAt: new Date(),
        sentAt: new Date()
      };
      const createdLog = await EmailLog.create(logEntry).catch(e => console.error('EmailLog create error:', e.message));
      results.push(createdLog || logEntry);
      continue;
    }

    // Validate email format and domain restriction
    const emailValidation = validateEdlEmail(recipient.email, {
      requireEdlDomain: enforceDomain,
      customDomain: allowedDomain
    });

    if (!emailValidation.valid) {
      failedCount++;
      const shortErr = emailValidation.error || `Email not on allowed domain @${allowedDomain}`;
      const logEntry = {
        tenderId,
        tenderNumber,
        recipientStaffId: staffId,
        staffId,
        idempotencyKey,
        type: 'BEC_APPOINTMENT',
        recipientName: recipient.name,
        recipientEmail: recipient.email || '',
        to: recipient.email || '',
        cc: '',
        subject: rendered.subject,
        role: roleForDb,
        status: 'failed',
        shortError: shortErr,
        fullError: `Email validation failed: ${emailValidation.error}. Configured allowed domain: @${allowedDomain}.`,
        error: shortErr,
        mode: smtpConfig.mailMode || 'redirect',
        attempts: 1,
        dispatchedBy: clerkEmail || clerkName,
        sentBy: clerkEmail || clerkName,
        createdAt: new Date(),
        sentAt: new Date()
      };
      const createdLog = await EmailLog.create(logEntry).catch(e => console.error('EmailLog create error:', e.message));
      results.push(createdLog || logEntry);
      continue;
    }

    // Addressing Rules (A2):
    // Chairman: To = chairman, no CC.
    // Member 1 / 2 / 3: To = that member, CC = the Chairman.
    // Never put other members in To/CC.
    const recipientCc = (!recipient.isChairman && chairmanEmail && chairmanEmail.toLowerCase() !== recipient.email.toLowerCase())
      ? chairmanEmail
      : '';

    // Dispatch via sendMail (with safe retry for temporary errors)
    const sendRes = await sendMail({
      to: recipient.email,
      cc: recipientCc || undefined,
      replyTo: clerkEmail || undefined,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html
    });

    const isSuccess = sendRes.success;
    const isSkipped = Boolean(sendRes.skipped);
    let finalStatus = 'failed';

    if (isSuccess) {
      sentCount++;
      finalStatus = 'sent';
    } else if (isSkipped) {
      skippedCount++;
      finalStatus = 'skipped';
    } else {
      failedCount++;
      finalStatus = 'failed';
    }

    const logEntry = {
      tenderId,
      tenderNumber,
      recipientStaffId: staffId,
      staffId,
      idempotencyKey,
      type: 'BEC_APPOINTMENT',
      recipientName: recipient.name,
      recipientEmail: recipient.email,
      to: recipient.email,
      cc: recipientCc || '',
      subject: rendered.subject,
      role: roleForDb,
      status: finalStatus,
      shortError: sendRes.shortError || (isSuccess ? null : (sendRes.error || 'Delivery failed')),
      fullError: sendRes.fullError || (isSuccess ? null : (sendRes.error || null)),
      error: sendRes.shortError || sendRes.error || null,
      messageId: sendRes.messageId || null,
      mode: sendRes.mailMode || smtpConfig.mailMode || 'redirect',
      attempts: 1,
      dispatchedBy: clerkEmail || clerkName,
      sentBy: clerkEmail || clerkName,
      createdAt: new Date(),
      sentAt: new Date()
    };

    const createdLog = await EmailLog.create(logEntry).catch(e => console.error('EmailLog create error:', e.message));
    results.push(createdLog || logEntry);

    // In-app notification
    if (recipient.userId) {
      await sendNotification({
        userId: recipient.userId,
        title: 'BEC Committee Appointment',
        message: `You have been appointed as ${recipient.displayRole} for tender ${tenderNumber}.`,
        tenderId,
        tenderNumber,
        type: 'workflow'
      }).catch(notifErr => console.error('In-app notification error:', notifErr.message));
    }
  }

  // AuditLog
  try {
    await AuditLog.create({
      user: clerkEmail || clerkName,
      type: 'email:bec_appointment',
      message: `Sent BEC Committee appointment emails for ${tenderNumber}. Sent: ${sentCount}, Failed: ${failedCount}, Skipped: ${skippedCount}`,
      ip_address: sentByUser.ip || ''
    });
  } catch (auditErr) {
    console.error('AuditLog creation error for BEC emails:', auditErr.message);
  }

  return {
    sent: sentCount,
    failed: failedCount,
    skipped: skippedCount,
    total: recipientsToProcess.length,
    results
  };
}

module.exports = {
  sendBecCommitteeEmails,
  lookupMemberContact,
  buildIdempotencyKey
};
