const EmailLog = require('../models/EmailLog');
const Record = require('../models/Record');
const { isSmtpConfigured, sendMail, parseSmtpError } = require('../services/mailService');

function isAuthError(errMsg) {
  if (!errMsg) return false;
  return parseSmtpError(errMsg).type === 'auth';
}

const MAX_RETRY_ATTEMPTS = 5;

/**
 * Retries sending pending emails (status: 'not_sent' or 'failed', retryCount < 5).
 * Safe to call manually or from a timer.
 * NON-RETRYABLE: Authentication errors are skipped and not re-attempted.
 */
async function processPendingEmails(triggerSource = 'scheduler') {
  if (!isSmtpConfigured()) {
    return { skipped: true, reason: 'SMTP not configured', sent: 0, failed: 0 };
  }

  try {
    // Find up to 30 pending emails that haven't exceeded retry attempts
    const pendingLogs = await EmailLog.find({
      status: { $in: ['not_sent', 'failed'] },
      recipientEmail: { $exists: true, $ne: '' },
      $or: [
        { retryCount: { $lt: MAX_RETRY_ATTEMPTS } },
        { retryCount: { $exists: false } }
      ]
    }).sort({ sentAt: 1 }).limit(30);

    if (pendingLogs.length === 0) {
      return { skipped: false, count: 0, sent: 0, failed: 0 };
    }

    // Filter out entries that had permanent auth errors
    const retryableLogs = pendingLogs.filter(log => !isAuthError(log.error));
    if (retryableLogs.length === 0) {
      return { skipped: true, reason: 'Remaining pending emails are authentication errors (requires credential update)', sent: 0, failed: 0 };
    }

    console.log(`[Email Retry] Processing ${retryableLogs.length} pending email(s) triggered by ${triggerSource}...`);

    let sentCount = 0;
    let failedCount = 0;

    for (const log of retryableLogs) {
      const tender = await Record.findById(log.tenderId);
      if (!tender) {
        log.status = 'failed';
        log.error = 'Associated tender record not found';
        log.retryCount = (log.retryCount || 0) + 1;
        log.lastAttemptAt = new Date();
        await log.save().catch(e => console.error('Error saving log:', e.message));
        failedCount++;
        continue;
      }

      const tenderNumber = tender.tender_number || tender.tenderNumber || log.tenderNumber;
      const description = tender.description || tender.item_description || 'Tender';
      const clerkUnit = tender.relevant_to || tender.relevantTo || 'CEB WPS2';
      const clerkName = log.sentBy || 'Procurement Office';
      const isChairman = (log.role || '').toLowerCase().includes('chairman');

      const subject = log.subject || `BEC Appointment - Tender ${tenderNumber}`;
      const plainText = `Dear ${log.recipientName},\n\n` +
        `You have been appointed as ${isChairman ? 'CHAIRMAN' : 'MEMBER'} of the Bid Evaluation Committee (BEC) for tender ${tenderNumber} - ${description}.\n\n` +
        `Unit/Office: ${clerkUnit}\n` +
        `Tender No: ${tenderNumber}\n` +
        `Description: ${description}\n\n` +
        `Regards,\n${clerkName}\n${clerkUnit}`;

      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #8B0A2B; padding: 22px; color: #ffffff; text-align: center;">
            <h2 style="margin: 0; font-size: 20px;">CEB Tender Management System</h2>
            <p style="margin: 6px 0 0 0; font-size: 13px; color: #fde8db;">Bid Evaluation Committee (BEC) Appointment</p>
          </div>
          <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
            <p>Dear <strong>${log.recipientName}</strong>,</p>
            <p>You have been appointed as <strong>${isChairman ? 'CHAIRMAN' : 'MEMBER'}</strong> of the Bid Evaluation Committee (BEC) for tender <strong>${tenderNumber}</strong> - ${description}.</p>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; margin: 18px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr><td style="padding: 4px 0; color: #64748b; width: 140px;">Unit/Office:</td><td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${clerkUnit}</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Tender No:</td><td style="padding: 4px 0; font-weight: bold; color: #8B0A2B;">${tenderNumber}</td></tr>
                <tr><td style="padding: 4px 0; color: #64748b;">Description:</td><td style="padding: 4px 0; color: #0f172a;">${description}</td></tr>
              </table>
            </div>
            <p style="margin-top: 24px; font-size: 13px; color: #64748b; border-top: 1px solid #f1f5f9; padding-top: 14px;">
              Regards,<br>
              <strong>${clerkName}</strong><br>
              ${clerkUnit}
            </p>
          </div>
        </div>
      `;

      const sendResult = await sendMail({
        to: log.recipientEmail,
        cc: log.cc || undefined,
        subject,
        text: plainText,
        html: htmlContent
      });

      log.retryCount = (log.retryCount || 0) + 1;
      log.lastAttemptAt = new Date();

      if (sendResult.success) {
        log.status = 'sent';
        log.messageId = sendResult.messageId || null;
        log.error = null;
        await log.save().catch(e => console.error('Error saving sent log:', e.message));
        sentCount++;
      } else {
        log.status = sendResult.not_sent ? 'not_sent' : 'failed';
        log.error = sendResult.error || 'SMTP delivery failed';
        await log.save().catch(e => console.error('Error saving failed log:', e.message));
        failedCount++;
      }
    }

    console.log(`[Email Retry] Finished processing pending emails: ${sentCount} sent, ${failedCount} failed.`);
    return { skipped: false, count: retryableLogs.length, sent: sentCount, failed: failedCount };
  } catch (err) {
    console.error('[Email Retry] Error during background retry:', err.message);
    return { skipped: false, error: err.message, sent: 0, failed: 0 };
  }
}

/**
 * Starts a recurring background interval that checks for pending emails every 5 minutes.
 */
function startPendingEmailScheduler(intervalMinutes = 5) {
  const ms = intervalMinutes * 60 * 1000;
  // Run an initial check 30 seconds after server startup
  setTimeout(() => {
    processPendingEmails('startup-scan').catch(e => console.error('[Email Scheduler initial scan]', e.message));
  }, 30000);

  const timer = setInterval(() => {
    processPendingEmails('5-min-scheduler').catch(e => console.error('[Email Scheduler interval]', e.message));
  }, ms);

  if (timer.unref) {
    timer.unref();
  }
}

module.exports = {
  processPendingEmails,
  startPendingEmailScheduler
};
