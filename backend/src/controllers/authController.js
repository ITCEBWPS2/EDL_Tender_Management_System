const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const AuditLog = require('../utils/auditLogger');
const { sendMail } = require('../utils/mailer');

const formatUserPayload = (user) => {
  const id = user._id.toString();

  return {
    _id: id,
    id,
    name: user.name || '',
    email: user.email || '',
    epfNumber: user.epf_number || '',
    role: user.role || 'Clerk',
    mustChangePassword: user.must_change_password !== undefined ? Boolean(user.must_change_password) : true
  };
};

exports.login = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        message: 'Database connection unavailable. MongoDB is not connected. Please ensure MongoDB is running or configure MONGODB_URI in backend/.env'
      });
    }

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Invalid email/EPF or password'
      });
    }

    const identifier = String(email).trim();

    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { epf_number: identifier }
      ]
    });

    if (!user) {
      console.log(
        `❌ LOGIN FAILED: Identifier not found -> ${identifier}`
      );

      await AuditLog.create({
        user: identifier,
        type: 'LOGIN_FAILED',
        message: `Failed login attempt: Identifier '${identifier}' not found`,
        req
      }).catch(err => console.error('AuditLog error:', err));

      return res.status(401).json({
        message: 'Invalid email/EPF or password'
      });
    }

    // Inactive accounts must not be allowed to authenticate.
    if (user.status && user.status !== 'Active') {
      await AuditLog.create({
        user: user.email,
        type: 'LOGIN_FAILED',
        message: `Failed login attempt: Inactive account (${user.email})`,
        req
      }).catch(err => console.error('AuditLog error:', err));

      return res.status(403).json({
        message: 'This user account is inactive. Please contact the system administrator.'
      });
    }

    const match = await bcrypt.compare(
      password,
      user.password
    );

    if (!match) {
      console.log(
        `❌ LOGIN FAILED: Password Mismatch for -> ${user.email}`
      );

      await AuditLog.create({
        user: user.email,
        type: 'LOGIN_FAILED',
        message: `Failed login attempt: Incorrect password for ${user.email}`,
        req
      }).catch(err => console.error('AuditLog error:', err));

      return res.status(401).json({
        message: 'Invalid email/EPF or password'
      });
    }

    console.log(
      `✅ LOGIN SUCCESS: Authenticated -> ${user.email}`
    );

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error(
        'JWT_SECRET environment variable is not configured'
      );
    }

    const payload = formatUserPayload(user);

    const token = jwt.sign(
      payload,
      secret,
      { expiresIn: '8h' }
    );

    try {
      user.last_login = new Date();
      await user.save();
    } catch (llErr) {
      console.error(
        'Last login update error:',
        llErr
      );
    }

    await AuditLog.create({
      user: user.email,
      type: 'login',
      message: `User logged in: ${user.email}`,
      req
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    return res.status(200).json({
      token,
      user: payload
    });

  } catch (err) {
    console.error('Server Error:', err);
    next(err);
  }
};

exports.verify = async (req, res, next) => {
  try {
    res.json({ user: req.user });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: 'Current password, new password, and confirmation are required.'
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: 'New password and confirm password do not match.'
      });
    }

    // Password complexity check:
    // minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number, 1 special character
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        message: 'New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.'
      });
    }

    const userId = req.user?.id || req.user?._id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect current password.' });
    }

    // Must NOT equal the current/demo password
    const isSameAsCurrent = await bcrypt.compare(newPassword, user.password);
    if (isSameAsCurrent) {
      return res.status(400).json({
        message: 'New password cannot be the same as your current or demo password.'
      });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    user.password = hashed;
    user.must_change_password = false;
    user.password_changed_at = new Date();
    await user.save();

    await AuditLog.create({
      user: user.email,
      type: 'password_change',
      message: `User changed password: ${user.email}`,
      req
    }).catch(err => console.error('AuditLog error:', err));

    const updatedPayload = formatUserPayload(user);
    const secret = process.env.JWT_SECRET;
    const token = jwt.sign(updatedPayload, secret, { expiresIn: '8h' });

    return res.status(200).json({
      message: 'Password changed successfully.',
      token,
      user: updatedPayload
    });
  } catch (err) {
    console.error('Change password error:', err);
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    const userEmail = req.user?.email || req.user?.name || 'User';
    await AuditLog.create({
      user: userEmail,
      type: 'logout',
      message: `User logged out: ${userEmail}`,
      req
    }).catch(err => console.error('AuditLog error:', err));

    return res.status(200).json({ message: 'Logged out successfully.' });
  } catch (err) {
    console.error('Logout error:', err);
    next(err);
  }
};

/* ─────────────────────────────────────────────────────────────────────────────
   HELPER: SHA-256 hash a plain token (never stored raw)
───────────────────────────────────────────────────────────────────────────── */
function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

/* ─────────────────────────────────────────────────────────────────────────────
   HELPER: constant-time comparison (prevents timing attacks)
───────────────────────────────────────────────────────────────────────────── */
function safeCompare(a, b) {
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   POST /api/auth/forgot-password  { email }
   PUBLIC – no auth middleware.
   Always returns the same 200 message regardless of whether the email exists.
───────────────────────────────────────────────────────────────────────────── */
const GENERIC_RESET_RESPONSE = {
  message: 'If this email is registered, a reset link has been sent.'
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(200).json(GENERIC_RESET_RESPONSE);
    }

    /* Audit the request regardless of outcome */
    AuditLog.create({
      user: email,
      type: 'PASSWORD_RESET_REQUESTED',
      message: `Password reset requested for: ${email}`,
      req
    }).catch(err => console.error('AuditLog error:', err));

    const user = await User.findOne({ email, status: 'Active' });

    if (!user) {
      /* Return generic message – do NOT reveal whether the account exists */
      return res.status(200).json(GENERIC_RESET_RESPONSE);
    }

    /* Generate a cryptographically random 32-byte token */
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    /* Store only the hash + expiry (overwrite any previous pending reset) */
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = expires;
    await user.save();

    /* Build the reset URL */
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;

    /* Email body */
    const logoUrl = 'https://i.imgur.com/placeholder-edl.png'; // fallback; real logo is bundled in frontend
    const htmlBody = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;font-family:Arial,sans-serif;background:#f4f4f4">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:30px 0">
    <tr><td align="center">
      <table width="500" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)">
        <!-- Header -->
        <tr>
          <td style="background:#8B0A2B;padding:28px 40px;text-align:center">
            <p style="color:#ffffff;font-size:20px;font-weight:700;margin:0;letter-spacing:0.5px">
              Electricity Distribution Lanka (Pvt) Ltd
            </p>
            <p style="color:#f9c0c0;font-size:13px;margin:4px 0 0">Tender Management System</p>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px 40px 28px">
            <p style="color:#1a1a1a;font-size:16px;margin:0 0 12px">Dear ${user.name},</p>
            <p style="color:#444;font-size:14px;line-height:1.6;margin:0 0 24px">
              We received a request to reset your password for the Tender Management System.
              Click the button below to set a new password. This link expires in
              <strong>30 minutes</strong>.
            </p>
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 28px">
              <tr>
                <td style="background:#8B0A2B;border-radius:8px;padding:14px 32px;text-align:center">
                  <a href="${resetUrl}" style="color:#ffffff;font-size:15px;font-weight:700;text-decoration:none">
                    Reset Password
                  </a>
                </td>
              </tr>
            </table>
            <p style="color:#666;font-size:13px;line-height:1.5;margin:0 0 8px">
              If the button doesn't work, copy and paste this link into your browser:
            </p>
            <p style="margin:0 0 24px;word-break:break-all">
              <a href="${resetUrl}" style="color:#8B0A2B;font-size:12px">${resetUrl}</a>
            </p>
            <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px">
            <p style="color:#888;font-size:12px;line-height:1.5;margin:0">
              If you did not request a password reset, you can safely ignore this email.
              Your password will not be changed.
            </p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f8f8f8;padding:16px 40px;text-align:center">
            <p style="color:#aaa;font-size:11px;margin:0">
              &copy; ${new Date().getFullYear()} Electricity Distribution Lanka (Pvt) Ltd. All rights reserved.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    const textBody = `Dear ${user.name},

You requested a password reset for the Tender Management System.

Reset link (expires in 30 minutes):
${resetUrl}

If you did not request this, ignore this email.

— Electricity Distribution Lanka (Pvt) Ltd`;

    const mailResult = await sendMail({
      to: user.email,
      subject: 'Reset your password – Tender Management System',
      text: textBody,
      html: htmlBody
    });

    if (mailResult.simulated) {
      console.log('\n[FORGOT PASSWORD] Reset link for', user.email, '→', resetUrl, '\n');
    }

    return res.status(200).json(GENERIC_RESET_RESPONSE);
  } catch (err) {
    console.error('forgotPassword error:', err);
    next(err);
  }
};

/* ─────────────────────────────────────────────────────────────────────────────
   GET /api/auth/reset-password/validate?token=&email=
   PUBLIC. Returns { valid: true|false }
───────────────────────────────────────────────────────────────────────────── */
exports.validateResetToken = async (req, res, next) => {
  try {
    const rawToken = String(req.query.token || '').trim();
    const email    = String(req.query.email  || '').trim().toLowerCase();

    if (!rawToken || !email) {
      return res.status(200).json({ valid: false });
    }

    const user = await User.findOne({ email, status: 'Active' });

    if (
      !user ||
      !user.passwordResetTokenHash ||
      !user.passwordResetExpires ||
      user.passwordResetExpires < new Date()
    ) {
      return res.status(200).json({ valid: false });
    }

    const incoming = hashToken(rawToken);
    const stored   = user.passwordResetTokenHash;

    if (!safeCompare(incoming, stored)) {
      return res.status(200).json({ valid: false });
    }

    return res.status(200).json({ valid: true });
  } catch (err) {
    console.error('validateResetToken error:', err);
    next(err);
  }
};

/* ─────────────────────────────────────────────────────────────────────────────
   POST /api/auth/reset-password  { email, token, newPassword, confirmPassword }
   PUBLIC. Single-use link; clears token after successful reset.
───────────────────────────────────────────────────────────────────────────── */
exports.resetPassword = async (req, res, next) => {
  try {
    const rawToken      = String(req.body.token       || '').trim();
    const email         = String(req.body.email       || '').trim().toLowerCase();
    const newPassword   = String(req.body.newPassword || '');
    const confirmPass   = String(req.body.confirmPassword || '');

    /* ── Basic field validation ── */
    if (!rawToken || !email || !newPassword || !confirmPass) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    if (newPassword !== confirmPass) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include an uppercase letter, lowercase letter, number, and special character.'
      });
    }

    /* ── Find user and validate token ── */
    const user = await User.findOne({ email, status: 'Active' });

    const invalid = () =>
      res.status(400).json({ message: 'This reset link is invalid or has expired.' });

    if (
      !user ||
      !user.passwordResetTokenHash ||
      !user.passwordResetExpires ||
      user.passwordResetExpires < new Date()
    ) {
      AuditLog.create({
        user: email,
        type: 'PASSWORD_RESET_FAILED',
        message: `Password reset failed (invalid/expired token) for: ${email}`,
        req
      }).catch(() => {});
      return invalid();
    }

    const incoming = hashToken(rawToken);
    if (!safeCompare(incoming, user.passwordResetTokenHash)) {
      AuditLog.create({
        user: email,
        type: 'PASSWORD_RESET_FAILED',
        message: `Password reset failed (token mismatch) for: ${email}`,
        req
      }).catch(() => {});
      return invalid();
    }

    /* ── Ensure new password differs from current ── */
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
      return res.status(400).json({
        message: 'New password cannot be the same as your current password.'
      });
    }

    /* ── Hash and save ── */
    user.password = await bcrypt.hash(newPassword, 10);
    user.password_changed_at   = new Date();
    user.passwordResetTokenHash = null;   // single-use: invalidate immediately
    user.passwordResetExpires   = null;
    user.must_change_password   = false;
    await user.save();

    AuditLog.create({
      user: email,
      type: 'PASSWORD_RESET_COMPLETED',
      message: `Password reset completed for: ${email}`,
      req
    }).catch(() => {});

    /* ── Send confirmation email ── */
    const confirmHtml = `
<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;background:#f4f4f4;padding:30px 0">
  <table width="500" cellpadding="0" cellspacing="0" style="margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
    <tr><td style="background:#8B0A2B;padding:24px;text-align:center">
      <p style="color:#fff;font-size:18px;font-weight:700;margin:0">Tender Management System</p>
    </td></tr>
    <tr><td style="padding:32px 40px">
      <p style="color:#1a1a1a;font-size:15px">Dear ${user.name},</p>
      <p style="color:#444;font-size:14px;line-height:1.6">
        Your password has been successfully reset. You can now sign in with your new password.
      </p>
      <p style="color:#888;font-size:12px;margin-top:24px">
        If you did not make this change, please contact your system administrator immediately.
      </p>
    </td></tr>
  </table>
</body>
</html>`;

    await sendMail({
      to: user.email,
      subject: 'Your password has been changed – Tender Management System',
      text: `Dear ${user.name},\n\nYour password has been successfully reset.\n\nIf you did not make this change, contact your administrator immediately.\n\n— Electricity Distribution Lanka (Pvt) Ltd`,
      html: confirmHtml
    }).catch(() => {});

    return res.status(200).json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    console.error('resetPassword error:', err);
    next(err);
  }
};


// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/reset-password-direct { email, newPassword, confirmPassword }
// Public endpoint to directly reset password without email link.
// ─────────────────────────────────────────────────────────────────────────────
exports.resetPasswordDirect = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    // Basic validation
    if (!email || !newPassword || !confirmPassword) {
      return res.status(400).json({ message: 'All fields are required.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
  console.log('newPassword received:', newPassword);
  console.log('regex test result:', passwordRegex.test(newPassword));
  console.log('resetPasswordDirect request body:', req.body);
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include an uppercase letter, lowercase letter, number, and special character.'
      });
    }

    // Find user (single collection, any role)
    const user = await User.findOne({ email, status: 'Active' });
    if (!user) {
      return res.status(404).json({ message: 'Email not found.' });
    }

    // Ensure new password differs from current
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
      return res.status(400).json({ message: 'New password cannot be the same as your current password.' });
    }

    // Hash and save
    const hashed = await bcrypt.hash(newPassword, 10);
    user.password = hashed;
    user.password_changed_at = new Date();
    user.must_change_password = false;
    await user.save();

    await AuditLog.create({
      user: email,
      type: 'PASSWORD_RESET_DIRECT',
      message: `Password reset directly via API for: ${email}`,
      req
    }).catch(() => {});

    try {
      const { sendNotification } = require('../utils/notificationHelper');
      await sendNotification({
        role: 'admin',
        type: 'system',
        title: 'Direct Password Reset',
        message: `Password was reset directly for user: ${email} (${user.name || 'User'})`,
        link: '/admin/users'
      });
    } catch (notifErr) {
      console.warn('Notification error on password reset direct:', notifErr.message);
    }

    return res.status(200).json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (err) {
    console.error('resetPasswordDirect error:', err);
    next(err);
  }
};


// ─────────────────────────────────────────────────────────────────────────────
// POST /api/auth/update-password { email, currentPassword, newPassword, confirmPassword }
// Public endpoint for users to update password by providing email and current password.
// ─────────────────────────────────────────────────────────────────────────────
exports.updatePassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const currentPassword = String(req.body.currentPassword || '');
    const newPassword = String(req.body.newPassword || '');
    const confirmPassword = String(req.body.confirmPassword || '');

    // 1. Required fields check
    if (!email || !currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: 'All fields are required (email, current password, new password, and confirmation).'
      });
    }

    // 2. Mismatch check
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: 'New password and confirm password do not match.'
      });
    }

    // 3. Password complexity check:
    // min 8 characters, at least 1 uppercase, 1 lowercase, 1 number, 1 special character
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        message: 'New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.'
      });
    }

    // 4. Find user by email and status Active
    const user = await User.findOne({ email, status: 'Active' }).select('+password');
    if (!user) {
      console.warn(`[updatePassword] User not found or inactive for email: ${email}`);
      return res.status(401).json({
        message: 'Invalid email or current password.'
      });
    }

    // 5. Verify current password
    const isCurrentMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isCurrentMatch) {
      console.warn(`[updatePassword] Current password mismatch for email: ${email}`);
      return res.status(401).json({
        message: 'Invalid email or current password.'
      });
    }

    // 6. Ensure new password is not same as current password
    const isSameAsCurrent = await bcrypt.compare(newPassword, user.password);
    if (isSameAsCurrent) {
      return res.status(400).json({
        message: 'New password must be different from the current password.'
      });
    }

    // 7. Hash new password and save
    const hashed = await bcrypt.hash(newPassword, 10);
    user.password = hashed;
    user.password_changed_at = new Date();
    user.must_change_password = false;
    await user.save();

    // 8. Audit log
    await AuditLog.create({
      user: email,
      type: 'password_update',
      message: `Password updated via public form for: ${email}`,
      req
    }).catch(err => console.error('AuditLog error:', err));

    return res.status(200).json({
      message: 'Password updated successfully. Sign in with your new password.'
    });
  } catch (err) {
    console.error('updatePassword error:', err);
    return res.status(500).json({
      message: 'An error occurred while updating the password. Please try again later.'
    });
  }
};
