const nodemailer = require('nodemailer');
const SystemSetting = require('../models/SystemSetting');
const { encryptSecret, decryptSecret } = require('../utils/crypto');

let transporter = null;
let lastConfigHash = '';

/**
 * Trims whitespace and quotes (' or ") from environment variable strings.
 */
function cleanEnvValue(val) {
  if (val === undefined || val === null) return '';
  let str = String(val).trim();
  if ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }
  return str;
}

/**
 * Extracts a concise, human-friendly summary from raw SMTP / network errors.
 */
function parseSmtpError(err) {
  if (!err) return { short: 'Unknown delivery error', full: '' };
  const raw = String(err && err.message ? err.message : err).trim();
  const lower = raw.toLowerCase();

  if (
    lower.includes('invalid login') ||
    lower.includes('534-5.7.9') ||
    lower.includes('535') ||
    lower.includes('eauth') ||
    lower.includes('bad credentials') ||
    lower.includes('authentication failed') ||
    lower.includes('application-specific password')
  ) {
    return {
      short: 'Authentication failed (check SMTP username / password)',
      full: raw,
      type: 'auth'
    };
  }

  if (lower.includes('relay access denied') || lower.includes('550 5.7.1') || lower.includes('554 5.7.1') || lower.includes('relaying denied')) {
    return {
      short: 'Relay access denied by mail server (check IP whitelist / sender address)',
      full: raw,
      type: 'relay'
    };
  }

  if (lower.includes('econnrefused') || lower.includes('connection refused')) {
    return {
      short: 'Cannot connect to SMTP server (connection refused)',
      full: raw,
      type: 'connection'
    };
  }

  if (lower.includes('enotfound') || lower.includes('getaddrinfo')) {
    return {
      short: 'Cannot reach SMTP host (hostname not found)',
      full: raw,
      type: 'host'
    };
  }

  if (lower.includes('etimedout') || lower.includes('timed out') || lower.includes('greeting never received')) {
    return {
      short: 'SMTP connection timed out',
      full: raw,
      type: 'timeout'
    };
  }

  if (lower.includes('certificate') || lower.includes('self signed') || lower.includes('unable to verify') || lower.includes('depth zero self signed cert')) {
    return {
      short: 'SSL/TLS certificate verification failed',
      full: raw,
      type: 'certificate'
    };
  }

  if (lower.includes('smtp settings missing') || lower.includes('not configured')) {
    return {
      short: 'SMTP not configured in system settings',
      full: raw,
      type: 'missing'
    };
  }

  if (lower.includes('no valid email') || lower.includes('recipient is missing') || lower.includes('550 5.1.1')) {
    return {
      short: 'Invalid or missing recipient email',
      full: raw,
      type: 'recipient'
    };
  }

  return {
    short: raw.length > 70 ? `${raw.slice(0, 67)}...` : raw,
    full: raw,
    type: 'unknown'
  };
}

/**
 * Retrieves the effective SMTP configuration.
 * Checks MongoDB SystemSetting (key: 'smtp_config') first.
 * If present, decrypts the password at rest.
 * Falls back to process.env.
 */
async function getEffectiveSmtpConfig() {
  try {
    const dbSetting = await SystemSetting.findOne({ key: 'smtp_config' }).lean();
    if (dbSetting && dbSetting.value && dbSetting.value.host) {
      const v = dbSetting.value;
      const connectionMode = v.connectionMode || (v.user ? 'authenticated' : 'relay');
      const port = parseInt(String(v.port || '587'), 10);
      const security = v.security || (port === 465 ? 'ssl_tls' : (port === 587 || port === 2525 ? 'starttls' : 'none'));
      const isSecure = security === 'ssl_tls';
      const rejectUnauthorized = v.rejectUnauthorized !== undefined ? Boolean(v.rejectUnauthorized) : true;

      let decryptedPass = '';
      if (connectionMode === 'authenticated' && v.pass) {
        try {
          decryptedPass = decryptSecret(v.pass);
        } catch (decErr) {
          console.warn('[MailService] Failed to decrypt saved SMTP password:', decErr.message);
          decryptedPass = '';
        }
      }

      const senderName = cleanEnvValue(v.senderName || v.fromName) || 'EDL Tender Management';
      const senderEmail = cleanEnvValue(v.senderEmail || v.fromAddress || v.user);
      const mailFrom = senderEmail ? `"${senderName}" <${senderEmail}>` : 'EDL Tender Management <tender.system@edl.lk>';
      const allowedDomain = cleanEnvValue(v.allowedDomain || process.env.EDL_EMAIL_DOMAIN || 'edl.lk').toLowerCase().replace(/^@/, '');
      const enforceDomain = v.enforceDomain !== undefined ? Boolean(v.enforceDomain) : true;
      const mailMode = cleanEnvValue(v.mailMode || process.env.MAIL_MODE || (process.env.NODE_ENV === 'production' ? 'live' : 'redirect')).toLowerCase();
      const redirectTo = cleanEnvValue(v.redirectTo || process.env.MAIL_REDIRECT_TO || 'test@edl.lk');

      return {
        connectionMode,
        host: cleanEnvValue(v.host),
        port,
        security,
        secure: isSecure,
        rejectUnauthorized,
        user: connectionMode === 'authenticated' ? cleanEnvValue(v.user) : '',
        pass: decryptedPass,
        hasSavedPassword: Boolean(v.pass),
        senderName,
        senderEmail,
        mailFrom,
        allowedDomain,
        enforceDomain,
        mailMode,
        redirectTo,
        source: 'database'
      };
    }
  } catch (err) {
    console.warn('[MailService] Error fetching DB SMTP settings, falling back to env:', err.message);
  }

  // Fallback to process.env
  const host = cleanEnvValue(process.env.SMTP_HOST);
  const portStr = cleanEnvValue(process.env.SMTP_PORT) || '587';
  const port = parseInt(portStr, 10);
  const user = cleanEnvValue(process.env.SMTP_USER);
  const pass = cleanEnvValue(process.env.SMTP_PASS);
  const secureEnv = cleanEnvValue(process.env.SMTP_SECURE);
  const isSecure = secureEnv ? (secureEnv.toLowerCase() === 'true') : (port === 465);
  const security = isSecure ? 'ssl_tls' : (port === 587 ? 'starttls' : 'none');
  const connectionMode = user ? 'authenticated' : 'relay';

  const senderName = cleanEnvValue(process.env.MAIL_FROM_NAME) || 'EDL Tender Management';
  const senderEmail = cleanEnvValue(process.env.MAIL_FROM_ADDRESS) || user || 'tender.system@edl.lk';
  const mailFrom = cleanEnvValue(process.env.MAIL_FROM) || `"${senderName}" <${senderEmail}>`;
  const allowedDomain = cleanEnvValue(process.env.EDL_EMAIL_DOMAIN || 'edl.lk').toLowerCase().replace(/^@/, '');
  const enforceDomain = process.env.ALLOW_NON_EDL_EMAILS === 'true' ? false : true;
  const mailMode = cleanEnvValue(process.env.MAIL_MODE || (process.env.NODE_ENV === 'production' ? 'live' : 'redirect')).toLowerCase();
  const redirectTo = cleanEnvValue(process.env.MAIL_REDIRECT_TO || 'test@edl.lk');

  return {
    connectionMode,
    host,
    port,
    security,
    secure: isSecure,
    rejectUnauthorized: true,
    user,
    pass,
    hasSavedPassword: Boolean(pass),
    senderName,
    senderEmail,
    mailFrom,
    allowedDomain,
    enforceDomain,
    mailMode,
    redirectTo,
    source: 'env'
  };
}

/**
 * Checks whether SMTP settings are configured.
 */
async function isSmtpConfigured() {
  const config = await getEffectiveSmtpConfig();
  if (!config.host) return false;
  if (config.connectionMode === 'authenticated') {
    return Boolean(config.user && config.pass);
  }
  return true; // Relay mode only needs host
}

/**
 * Creates or returns the configured nodemailer transporter.
 * Supports runtime rebuild whenever settings change.
 */
async function getTransporterAsync(forceRebuild = false) {
  const config = await getEffectiveSmtpConfig();
  const currentHash = `${config.connectionMode}:${config.host}:${config.port}:${config.security}:${config.secure}:${config.rejectUnauthorized}:${config.user}:${config.pass}`;

  if (!forceRebuild && transporter && lastConfigHash === currentHash) {
    return { transporter, config };
  }

  if (config.host) {
    const isSslTls = config.security === 'ssl_tls' || (config.secure && config.port === 465);
    const requireTls = config.security === 'starttls';

    const transportOpts = {
      host: config.host,
      port: config.port,
      secure: isSslTls,
      requireTLS: requireTls,
      tls: {
        rejectUnauthorized: config.rejectUnauthorized
      }
    };

    if (config.connectionMode === 'authenticated' && config.user && config.pass) {
      transportOpts.auth = {
        user: config.user,
        pass: config.pass
      };
    }

    transporter = nodemailer.createTransport(transportOpts);
    lastConfigHash = currentHash;
  } else {
    transporter = null;
    lastConfigHash = '';
  }

  return { transporter, config };
}

/**
 * Synchronous backward-compatible transporter getter.
 */
function getTransporter() {
  return transporter;
}

/**
 * Resets the in-memory transporter so subsequent calls fetch fresh DB settings.
 */
function resetTransporter() {
  transporter = null;
  lastConfigHash = '';
}

/**
 * Verifies SMTP connection and credentials at runtime.
 */
async function verifySmtpConnection() {
  const { transporter: client, config } = await getTransporterAsync(true);

  if (!config.host) {
    return {
      configured: false,
      ready: false,
      message: 'SMTP settings missing (host not configured)',
      shortError: 'SMTP host is not configured',
      host: '',
      port: String(config.port || 587),
      source: config.source,
      mailMode: config.mailMode
    };
  }

  if (config.connectionMode === 'authenticated' && (!config.user || !config.pass)) {
    return {
      configured: false,
      ready: false,
      message: 'SMTP credentials missing (username or password not set for authenticated mode)',
      shortError: 'Username and password required for authenticated SMTP',
      host: config.host,
      port: String(config.port),
      source: config.source,
      mailMode: config.mailMode
    };
  }

  if (!client) {
    return {
      configured: false,
      ready: false,
      message: 'Failed to initialize SMTP transporter',
      shortError: 'Transporter initialization error',
      source: config.source,
      mailMode: config.mailMode
    };
  }

  try {
    await client.verify();
    return {
      configured: true,
      ready: true,
      message: `Connected successfully [mode: ${config.mailMode}]`,
      shortError: null,
      host: config.host,
      port: String(config.port),
      user: config.user ? `${config.user.slice(0, 3)}***` : '',
      mailMode: config.mailMode,
      source: config.source
    };
  } catch (err) {
    const parsed = parseSmtpError(err);
    return {
      configured: true,
      ready: false,
      message: err.message || 'SMTP verification failed',
      shortError: parsed.short,
      fullError: parsed.full,
      errorType: parsed.type,
      host: config.host,
      port: String(config.port),
      user: config.user ? `${config.user.slice(0, 3)}***` : '',
      mailMode: config.mailMode,
      source: config.source
    };
  }
}

/**
 * Sends a single email with a single delivery attempt.
 */
async function sendMailSingle({ to, cc, replyTo, subject, text, html, attachments = [] }) {
  if (!to || typeof to !== 'string' || !to.trim()) {
    return {
      success: false,
      skipped: true,
      error: 'Recipient email is missing'
    };
  }

  const { transporter: client, config } = await getTransporterAsync();
  const mailMode = config.mailMode || 'redirect';

  // Mode: disabled -> don't send, mark skipped
  if (mailMode === 'disabled') {
    return {
      success: false,
      skipped: true,
      error: 'Delivery skipped (Mail mode is Disabled)'
    };
  }

  if (!client || !config.host) {
    return {
      success: false,
      not_sent: true,
      error: 'SMTP host is not configured'
    };
  }

  if (config.connectionMode === 'authenticated' && (!config.user || !config.pass)) {
    return {
      success: false,
      not_sent: true,
      error: 'SMTP credentials missing'
    };
  }

  try {
    let finalTo = to;
    let finalCc = cc;
    let finalSubject = subject;
    let finalText = text;
    let finalHtml = html;

    // Mode: redirect -> Send ONLY to configured redirectTo with banner
    if (mailMode === 'redirect') {
      const redirectTo = config.redirectTo || 'test@edl.lk';
      finalTo = redirectTo;
      finalCc = undefined; // Do not CC original recipient in redirect mode
      finalSubject = `[REDIRECT to: ${to}${cc ? ` | CC: ${cc}` : ''}] ${subject}`;

      const redirectBannerText = `\n=======================================================\n[DEVELOPMENT / REDIRECT MODE]\nOriginal Intended TO: ${to}\nOriginal Intended CC: ${cc || 'None'}\n=======================================================\n\n`;
      finalText = redirectBannerText + (text || '');

      const redirectBannerHtml = `
        <div style="background-color: #FEF3C7; border: 2px solid #F59E0B; padding: 12px 16px; margin-bottom: 20px; border-radius: 6px; font-family: sans-serif; font-size: 13px; color: #92400E;">
          <strong>[DEVELOPMENT / REDIRECT MODE]</strong><br>
          <strong>Original Intended TO:</strong> ${to}<br>
          <strong>Original Intended CC:</strong> ${cc || 'None'}
        </div>
      `;
      finalHtml = html ? (redirectBannerHtml + html) : redirectBannerHtml;
    }

    const mailPayload = {
      from: config.mailFrom,
      to: finalTo,
      subject: finalSubject,
      text: finalText,
      html: finalHtml,
      attachments
    };
    if (finalCc) mailPayload.cc = finalCc;
    if (replyTo) mailPayload.replyTo = replyTo;

    const info = await client.sendMail(mailPayload);
    const wasAccepted = Array.isArray(info.accepted) && info.accepted.length > 0;

    if (wasAccepted) {
      return {
        success: true,
        messageId: info.messageId,
        accepted: info.accepted,
        redirectedTo: mailMode === 'redirect' ? finalTo : null,
        mailMode
      };
    } else {
      return {
        success: false,
        error: `Message rejected by SMTP server for ${finalTo}`
      };
    }
  } catch (err) {
    const parsed = parseSmtpError(err);
    return {
      success: false,
      error: err.message || 'SMTP delivery failed',
      shortError: parsed.short,
      fullError: parsed.full,
      errorType: parsed.type,
      isAuth: parsed.type === 'auth',
      isRelay: parsed.type === 'relay',
      isRecipient: parsed.type === 'recipient'
    };
  }
}

/**
 * Sends an email with up to 2 retries with delay for temporary errors.
 * NON-RETRYABLE: Authentication, relay-denied, and invalid-recipient errors are NEVER retried.
 */
async function sendMail(options) {
  const maxRetries = 2;
  const retryDelayMs = 600;

  let result = await sendMailSingle(options);
  if (result.success || result.not_sent || result.skipped) {
    return result;
  }

  // Never retry auth, relay-denied or invalid recipient errors
  const isPermanent = result.isAuth || result.isRelay || result.isRecipient ||
    ['auth', 'relay', 'recipient'].includes(result.errorType);

  if (isPermanent) {
    console.warn(`[MailService] Permanent error encountered (${result.errorType || 'auth/relay/recipient'}). Skipping retry.`);
    return result;
  }

  // Retry up to maxRetries times for transient network/server errors (timeout, 4xx, connection reset)
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[MailService] Retrying send to ${options.to} (attempt ${attempt}/${maxRetries})...`);
    await new Promise(res => setTimeout(res, retryDelayMs * attempt));
    result = await sendMailSingle(options);
    if (result.success || result.not_sent || result.skipped) {
      return result;
    }
    const isNowPermanent = result.isAuth || result.isRelay || result.isRecipient ||
      ['auth', 'relay', 'recipient'].includes(result.errorType);
    if (isNowPermanent) {
      return result;
    }
  }

  return result;
}

module.exports = {
  sendMail,
  sendMailSingle,
  getTransporter,
  getTransporterAsync,
  resetTransporter,
  isSmtpConfigured,
  verifySmtpConnection,
  getEffectiveSmtpConfig,
  parseSmtpError,
  cleanEnvValue
};
