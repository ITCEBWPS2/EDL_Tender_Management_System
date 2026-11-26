/**
 * BEC Appointment Email Template
 *
 * Rules:
 * - Plain-text style layout exactly as specified.
 * - Monospace-free HTML version that mirrors the text alignment cleanly.
 * - HTML-escapes all dynamic values.
 * - Omits Member 3 line if no Member 3.
 * - Omits "| Tel: ..." if clerk has no phone.
 * - Omits clerk_designation line if empty.
 * - Never prints "{{...}}", "undefined", "null" or dangling separators.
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
 * Validates and normalizes string values, returning empty string for null/undefined/'null'/'undefined'.
 */
function cleanVal(v) {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  if (s === 'undefined' || s === 'null') return '';
  return s;
}

/**
 * Renders the BEC appointment email.
 *
 * @param {Object} data
 * @param {string} data.member_name - Recipient's full name
 * @param {string} data.role - Role title ("Chairman" | "Member 1" | "Member 2" | "Member 3")
 * @param {string} data.tender_no - Tender number
 * @param {string} data.tender_for - Tender description
 * @param {string} data.chairman_name - Full name of chairman (with designation if in stored name)
 * @param {string} data.member1_name - Full name of member 1
 * @param {string} data.member2_name - Full name of member 2
 * @param {string} [data.member3_name] - Full name of member 3 (optional)
 * @param {string} data.clerk_name - Logged-in clerk's name
 * @param {string} [data.clerk_designation] - Logged-in clerk's designation
 * @param {string} data.clerk_email - Logged-in clerk's email
 * @param {string} [data.clerk_phone] - Logged-in clerk's phone
 * @returns {{ subject: string, text: string, html: string }}
 */
function renderBecEmail(data = {}) {
  const member_name = cleanVal(data.member_name);
  const role = cleanVal(data.role) || 'Member';
  const role_upper = role.toUpperCase();
  const tender_no = cleanVal(data.tender_no);
  const tender_for = cleanVal(data.tender_for);

  const chairman_name = cleanVal(data.chairman_name);
  const member1_name = cleanVal(data.member1_name);
  const member2_name = cleanVal(data.member2_name);
  const member3_name = cleanVal(data.member3_name);

  const clerk_name = cleanVal(data.clerk_name) || 'Clerk (Procurement)';
  const clerk_designation = cleanVal(data.clerk_designation);
  const clerk_email = cleanVal(data.clerk_email);
  const clerk_phone = cleanVal(data.clerk_phone);

  const subject = `BEC Appointment - Tender ${tender_no}`;

  // ── 1. PLAIN TEXT VERSION ──────────────────────────────────────
  const textLines = [
    `Dear ${member_name},`,
    '',
    `APPOINTMENT AS ${role_upper} – BID EVALUATION COMMITTEE (BEC)`,
    '',
    `You have been appointed as the ${role} of the Bid Evaluation Committee for the following tender.`,
    '',
    'TENDER DETAILS',
    `Tender No  : ${tender_no}`,
    `Tender for  : ${tender_for}`,
    '',
    'BEC COMMITTEE',
    `Chairman   : ${chairman_name}`,
    `Member 1   : ${member1_name}`,
    `Member 2   : ${member2_name}`
  ];

  if (member3_name) {
    textLines.push(`Member 3   : ${member3_name}`);
  }

  textLines.push(
    '',
    'Thank you.',
    '',
    'Best regards,',
    clerk_name
  );

  if (clerk_designation) {
    textLines.push(clerk_designation);
  }

  textLines.push(
    'CEB Tender Management System',
    'Western Province South II (WPS2)'
  );

  let contactLine = '';
  if (clerk_email && clerk_phone) {
    contactLine = `Email: ${clerk_email}  |  Tel: ${clerk_phone}`;
  } else if (clerk_email) {
    contactLine = `Email: ${clerk_email}`;
  } else if (clerk_phone) {
    contactLine = `Tel: ${clerk_phone}`;
  }

  if (contactLine) {
    textLines.push(contactLine);
  }

  textLines.push(
    '',
    'This is a system-generated email. Please reply to the Reply-To address for any queries.'
  );

  const text = textLines.join('\n');

  // ── 2. HTML VERSION ──────────────────────────────────────────
  // Mirroring the exact plain-text layout using clean, proportional typography and aligned grid
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #1e293b; background-color: #ffffff;">
  <div style="max-width: 650px; margin: 0 auto;">
    <p style="margin: 0 0 16px 0;">Dear ${escapeHtml(member_name)},</p>

    <p style="margin: 0 0 16px 0; font-weight: bold; color: #0f172a;">
      APPOINTMENT AS ${escapeHtml(role_upper)} &ndash; BID EVALUATION COMMITTEE (BEC)
    </p>

    <p style="margin: 0 0 20px 0;">
      You have been appointed as the ${escapeHtml(role)} of the Bid Evaluation Committee for the following tender.
    </p>

    <div style="margin: 0 0 20px 0;">
      <div style="font-weight: bold; color: #0f172a; margin-bottom: 8px;">TENDER DETAILS</div>
      <table style="border-collapse: collapse; font-size: 14px; width: 100%; max-width: 550px;">
        <tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Tender No</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; font-weight: 600; color: #0f172a;">${escapeHtml(tender_no)}</td>
        </tr>
        <tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Tender for</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; color: #0f172a;">${escapeHtml(tender_for)}</td>
        </tr>
      </table>
    </div>

    <div style="margin: 0 0 24px 0;">
      <div style="font-weight: bold; color: #0f172a; margin-bottom: 8px;">BEC COMMITTEE</div>
      <table style="border-collapse: collapse; font-size: 14px; width: 100%; max-width: 550px;">
        <tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Chairman</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; color: #0f172a;">${escapeHtml(chairman_name)}</td>
        </tr>
        <tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Member 1</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; color: #0f172a;">${escapeHtml(member1_name)}</td>
        </tr>
        <tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Member 2</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; color: #0f172a;">${escapeHtml(member2_name)}</td>
        </tr>
        ${member3_name ? `<tr>
          <td style="padding: 2px 12px 2px 0; white-space: nowrap; vertical-align: top; width: 110px; color: #334155;">Member 3</td>
          <td style="padding: 2px 8px 2px 0; vertical-align: top; width: 10px;">:</td>
          <td style="padding: 2px 0; vertical-align: top; color: #0f172a;">${escapeHtml(member3_name)}</td>
        </tr>` : ''}
      </table>
    </div>

    <p style="margin: 0 0 16px 0;">Thank you.</p>

    <div style="margin: 0 0 24px 0; color: #334155;">
      <div>Best regards,</div>
      <div style="font-weight: 600; color: #0f172a;">${escapeHtml(clerk_name)}</div>
      ${clerk_designation ? `<div>${escapeHtml(clerk_designation)}</div>` : ''}
      <div>CEB Tender Management System</div>
      <div>Western Province South II (WPS2)</div>
      ${contactLine ? `<div style="margin-top: 4px;">${escapeHtml(contactLine)}</div>` : ''}
    </div>

    <p style="margin: 24px 0 0 0; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
      This is a system-generated email. Please reply to the Reply-To address for any queries.
    </p>
  </div>
</body>
</html>`;

  return {
    subject,
    text,
    html
  };
}

module.exports = {
  renderBecEmail,
  escapeHtml
};
