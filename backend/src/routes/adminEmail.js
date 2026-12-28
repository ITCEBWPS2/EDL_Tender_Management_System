const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  verifySmtpConnection,
  sendMail,
  getEffectiveSmtpConfig,
  resetTransporter
} = require('../services/mailService');
const EmailLog = require('../models/EmailLog');
const Record = require('../models/Record');
const Committee = require('../models/Committee');
const { sendBecCommitteeEmails } = require('../utils/becEmailService');
const { processPendingEmails } = require('../utils/emailRetryService');
const AuditLog = require('../utils/auditLogger');
const SystemSetting = require('../models/SystemSetting');
const { encryptSecret } = require('../utils/crypto');
const { renderBecEmail } = require('../templates/becAppointment');

/**
 * Validates system sender email against configured domain:
 * Must be firstname.secondname@edl.lk OR a configured system mailbox such as tender.system@edl.lk
 * Allow lowercase letters, digits, dots, hyphens before @<domain>.
 */
function isValidEdlSender(email, domain = 'edl.lk') {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  const pattern = new RegExp(`^[a-z0-9]+(?:[.-][a-z0-9]+)*@${domain.replace('.', '\\.')}$`);
  return pattern.test(clean);
}

/**
 * GET /api/admin/email/settings
 * Super Admin only: returns the current email configuration (masked).
 */
router.get('/settings', protect, authorize(['super_admin']), async (req, res, next) => {
  try {
    const config = await getEffectiveSmtpConfig();
    res.json({
      connectionMode: config.connectionMode || 'authenticated',
      host: config.host || '',
      port: String(config.port || '587'),
      security: config.security || 'starttls',
      secure: config.secure || false,
      rejectUnauthorized: config.rejectUnauthorized !== undefined ? config.rejectUnauthorized : true,
      user: config.user || '',
      hasSavedPassword: config.hasSavedPassword,
      senderName: config.senderName || 'EDL Tender Management',
      senderEmail: config.senderEmail || '',
      allowedDomain: config.allowedDomain || 'edl.lk',
      enforceDomain: config.enforceDomain !== undefined ? config.enforceDomain : true,
      mailMode: config.mailMode || 'redirect',
      redirectTo: config.redirectTo || 'test@edl.lk',
      source: config.source || 'env'
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/email/status
 * Super Admin or Admin can view connection status.
 */
router.get('/status', protect, authorize(['admin', 'super_admin']), async (req, res, next) => {
  try {
    const result = await verifySmtpConnection();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/email/settings
 * Super Admin only: saves email settings to DB with encrypted password at rest.
 * Rebuilds the nodemailer transporter at runtime.
 */
router.post('/settings', protect, authorize(['super_admin']), async (req, res, next) => {
  try {
    const {
      connectionMode = 'authenticated',
      host,
      port = '587',
      security = 'starttls',
      rejectUnauthorized = true,
      user,
      pass,
      senderName = 'EDL Tender Management',
      senderEmail,
      allowedDomain = 'edl.lk',
      enforceDomain = true,
      mailMode = 'redirect',
      redirectTo = 'test@edl.lk'
    } = req.body;

    if (!host || !host.trim()) {
      return res.status(400).json({ message: 'SMTP Host is required' });
    }

    const portNum = parseInt(String(port), 10);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      return res.status(400).json({ message: 'Port must be a valid integer between 1 and 65535' });
    }

    const cleanDomain = String(allowedDomain || 'edl.lk').trim().toLowerCase().replace(/^@/, '');
    if (!cleanDomain) {
      return res.status(400).json({ message: 'Allowed email domain is required' });
    }

    // Validate System Sender Email
    const cleanSender = String(senderEmail || '').trim().toLowerCase();
    if (!cleanSender) {
      return res.status(400).json({ message: 'System Sender Email is required' });
    }
    if (enforceDomain && !isValidEdlSender(cleanSender, cleanDomain)) {
      return res.status(400).json({
        message: `System Sender Email must be an official @${cleanDomain} address (e.g. firstname.secondname@${cleanDomain} or tender.system@${cleanDomain})`
      });
    }

    // Authenticated mode requirements
    let encryptedPass = null;
    if (connectionMode === 'authenticated') {
      if (!user || !user.trim()) {
        return res.status(400).json({ message: 'SMTP Username is required in Authenticated mode' });
      }

      // If user supplied a new password, encrypt it
      if (pass && pass.trim()) {
        try {
          encryptedPass = encryptSecret(pass.trim());
        } catch (encErr) {
          return res.status(500).json({
            message: `Encryption error: ${encErr.message}. Ensure SETTINGS_ENCRYPTION_KEY is set in environment.`
          });
        }
      } else {
        // Retain existing password if not provided
        const existing = await SystemSetting.findOne({ key: 'smtp_config' }).lean();
        if (existing?.value?.pass) {
          encryptedPass = existing.value.pass;
        } else {
          return res.status(400).json({ message: 'SMTP Password is required for Authenticated mode' });
        }
      }
    }

    // Prepare DB setting value: secure is true ONLY for explicit SSL/TLS (port 465 style)
    const isSecure = security === 'ssl_tls';
    const cleanFromName = String(senderName || 'EDL Tender Management').trim();
    const mailFrom = `"${cleanFromName}" <${cleanSender}>`;

    const settingValue = {
      connectionMode,
      host: host.trim(),
      port: portNum,
      security,
      secure: isSecure,
      rejectUnauthorized: rejectUnauthorized === true || rejectUnauthorized === 'true',
      user: connectionMode === 'authenticated' ? String(user).trim() : '',
      pass: encryptedPass,
      senderName: cleanFromName,
      senderEmail: cleanSender,
      mailFrom,
      allowedDomain: cleanDomain,
      enforceDomain: enforceDomain === true || enforceDomain === 'true',
      mailMode: ['live', 'redirect', 'disabled'].includes(mailMode) ? mailMode : 'redirect',
      redirectTo: String(redirectTo || 'test@edl.lk').trim()
    };

    await SystemSetting.findOneAndUpdate(
      { key: 'smtp_config' },
      {
        value: settingValue,
        updated_by: req.user?.email || 'super_admin'
      },
      { upsert: true, new: true }
    );

    // Rebuild runtime transporter
    resetTransporter();

    // Verify connection at runtime
    const verifyResult = await verifySmtpConnection();

    // Audit log (never log password)
    await AuditLog.create({
      user: req.user?.email || 'super_admin',
      type: 'settings:email_update',
      message: `Updated email settings: mode=${connectionMode}, host=${host.trim()}, port=${port}, mailMode=${settingValue.mailMode}, verified=${verifyResult.ready}`
    }).catch(e => console.error('AuditLog error:', e.message));

    res.json({
      success: true,
      ready: verifyResult.ready,
      message: verifyResult.ready
        ? 'Settings saved and connection verified successfully!'
        : `Settings saved, but connection failed: ${verifyResult.shortError || verifyResult.message}`,
      status: verifyResult
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/email/test
 * Sends a test email or sample BEC appointment email.
 */
router.post('/test', protect, authorize(['super_admin', 'admin']), async (req, res, next) => {
  try {
    const { to, isBecPreview } = req.body;
    if (!to || !to.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim())) {
      return res.status(400).json({ message: 'A valid recipient email address is required' });
    }

    const config = await getEffectiveSmtpConfig();
    const recipient = to.trim();

    let subject = 'EDL Tender Management - SMTP Test Email';
    let text = 'This is a test email sent from the EDL Tender Management System to verify that SMTP email delivery is operational.';
    let html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #8B0A2B; padding: 20px; color: #ffffff; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">EDL Tender Management System</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #fde8db;">SMTP Delivery Verification</p>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
          <p>Hello,</p>
          <p>This is a verification test email confirming that your EDL SMTP email settings are working correctly!</p>
          <div style="background: #f8fafc; border-left: 4px solid #10b981; padding: 12px; margin: 16px 0; font-size: 13px;">
            <strong>Status:</strong> Successfully connected and delivered via ${config.host}.
          </div>
          <p style="font-size: 12px; color: #64748b;">Dispatched at: ${new Date().toLocaleString()}</p>
        </div>
      </div>
    `;

    if (isBecPreview) {
      const sample = renderBecEmail({
        member_name: 'Test Recipient',
        role: 'Member 1',
        tender_no: 'EDL/WPS2/TEST/2026/01',
        tender_for: 'Sample Procurement for Email Verification',
        chairman_name: 'Eng. K. A. Perera (Chief Engineer)',
        member1_name: 'Test Recipient',
        member2_name: 'Mr. Sunil Shantha',
        member3_name: 'Ms. Dilani Silva',
        clerk_name: req.user?.name || 'Procurement Clerk',
        clerk_designation: 'Clerk 1 (Procurement)',
        clerk_email: req.user?.email || config.senderEmail,
        clerk_phone: '+94 11 234 5678'
      });
      subject = `[TEST PREVIEW] ${sample.subject}`;
      text = sample.text;
      html = sample.html;
    }

    const testResult = await sendMail({
      to: recipient,
      subject,
      text,
      html
    });

    if (testResult.success) {
      await AuditLog.create({
        user: req.user?.email,
        type: 'email:test',
        message: `Sent test email (${isBecPreview ? 'BEC preview' : 'standard'}) to ${recipient}`
      }).catch(e => console.error('AuditLog error:', e.message));

      return res.json({
        success: true,
        message: `Test email dispatched successfully to ${recipient}!`,
        mode: testResult.mailMode,
        redirectedTo: testResult.redirectedTo
      });
    } else {
      return res.status(400).json({
        success: false,
        message: testResult.shortError || testResult.error || 'Failed to dispatch test email'
      });
    }
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/email/retry-pending
 * Resends all pending / not_sent / failed emails once SMTP is configured.
 */
router.post('/retry-pending', protect, authorize(['admin', 'super_admin', 'clerk1']), async (req, res, next) => {
  try {
    const result = await processPendingEmails(`user:${req.user?.email || 'admin'}`);

    if (result.skipped) {
      return res.status(400).json({
        success: false,
        message: 'SMTP is not configured. Please configure SMTP in Settings > Email Settings.',
        sent: 0,
        failed: 0
      });
    }

    res.json({
      success: true,
      message: `Pending emails processed: ${result.sent} sent, ${result.failed} failed out of ${result.count || 0} pending email(s).`,
      sent: result.sent,
      failed: result.failed,
      count: result.count
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
