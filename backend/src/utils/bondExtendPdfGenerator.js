const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');
const layout = require('../config/bondExtendConfig');

const LOGO_PATH = path.join(__dirname, '../../../frontend/src/assets/edl-logo.png');

function formatLetterDateLong(d) {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

function formatLetterDateDot(d) {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
}

function formatCurrencyAmount(num) {
  if (num === null || num === undefined || isNaN(Number(num))) return '0.00';
  return Number(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/**
 * Resolves template placeholders within a text string using letter and tender metadata.
 */
function resolvePlaceholders(text, letter, meta, bondConfig) {
  if (!text) return '';
  const tenderNo = meta.tenderNumber || letter.myRef || '';
  const bondNo = letter.bondNumber || letter.bidBondNumber || '—';
  const amountFormatted = formatCurrencyAmount(letter.amount);
  const expireDateFormatted = formatLetterDateDot(letter.expiryDate);
  const extendDateFormatted = formatLetterDateDot(letter.extendUpToDate);
  const letterDateFormatted = formatLetterDateDot(letter.letterDate || new Date());
  const bidderName = letter.bidderName || '';
  const bankName = letter.bankName || '';

  return text
    .replace(/\{\{\s*tender_no\s*\}\}/gi, tenderNo)
    .replace(/\{\{\s*bond_no\s*\}\}/gi, bondNo)
    .replace(/\{\{\s*bid_bond_no\s*\}\}/gi, bondNo)
    .replace(/\{\{\s*amount\s*\}\}/gi, amountFormatted)
    .replace(/\{\{\s*expiry_date\s*\}\}/gi, expireDateFormatted)
    .replace(/\{\{\s*extend_date\s*\}\}/gi, extendDateFormatted)
    .replace(/\{\{\s*letter_date\s*\}\}/gi, letterDateFormatted)
    .replace(/\{\{\s*bidder_name\s*\}\}/gi, bidderName)
    .replace(/\{\{\s*bank_name\s*\}\}/gi, bankName);
}

/**
 * Draws the EDL Company Footer at the absolute bottom of the current page.
 */
function renderCompanyFooter(doc) {
  const left = layout.margins.leftPt;
  const contentWidth = layout.margins.contentWidthPt;
  const pageHeight = layout.pageSize.heightPt;
  const bottomMargin = layout.margins.bottomPt;

  const footerStartY = pageHeight - bottomMargin - 45;

  const fontRegular = layout.typography.pdfFontRegular;
  const fontBold = layout.typography.pdfFontBold;
  const footerData = layout.companyFooter;

  // Thin divider rule above footer
  doc.strokeColor('#64748b').lineWidth(0.5);
  doc.moveTo(left, footerStartY).lineTo(left + contentWidth, footerStartY).stroke();
  doc.strokeColor('#000000');

  let currentY = footerStartY + 5;

  doc.font(fontBold).fontSize(8.5).text(footerData.line1, left, currentY, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.2
  });
  currentY += 10.5;

  doc.font(fontRegular).fontSize(8).text(footerData.line2, left, currentY, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.2
  });
  currentY += 9.5;

  doc.text(footerData.line3, left, currentY, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.2
  });
  currentY += 9.5;

  doc.text(footerData.line4, left, currentY, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.2
  });
  currentY += 9.5;

  doc.text(footerData.line5, left, currentY, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.2
  });
}

/**
 * Renders a single bond extension letter onto the doc.
 */
function renderSingleLetter(doc, letter, meta) {
  const bondType = meta.bondType || 'bid';
  const bondConfig = layout.bondTypes[bondType] || layout.bondTypes.bid;

  const left = layout.margins.leftPt;
  const contentWidth = layout.margins.contentWidthPt;
  const fontRegular = layout.typography.pdfFontRegular;
  const fontBold = layout.typography.pdfFontBold;

  // 1. Header Logo (Configurable via SHOW_LETTER_LOGO)
  if (layout.SHOW_LETTER_LOGO && fs.existsSync(LOGO_PATH)) {
    try {
      doc.image(LOGO_PATH, left, doc.y, { width: 140 });
      doc.y += 48;
    } catch (e) {
      doc.y += 10;
    }
  } else {
    // Top margin without logo gap
    doc.y = layout.margins.topPt;
  }

  // 2. Reference Line: Your ref: ... My ref: ... Date: ...
  const yourRefText = `Your ref: ${letter.yourRef || ''}`;
  const myRefText = `My ref: ${letter.myRef || meta.tenderNumber || ''}`;
  const dateFormatted = formatLetterDateLong(letter.letterDate || new Date());
  const dateText = `Date: ${dateFormatted}`;

  doc.font(fontRegular).fontSize(10);
  doc.text(yourRefText, left, doc.y, { width: 150, continued: false });
  doc.text(myRefText, left + 180, doc.y - 12, { width: 150, continued: false });
  doc.text(dateText, left + 310, doc.y - 12, { width: 140, align: 'right' });

  doc.y += 16;

  // 3. Addressee Block
  doc.font(fontRegular).fontSize(12);
  const bidderName = letter.bidderName || (bondType === 'performance' ? 'Contractor Name' : 'Bidder Name');
  doc.text(bidderName, left, doc.y, { width: contentWidth });
  
  const addressLines = (letter.bidderAddress || '').split('\n').map(l => l.trim()).filter(Boolean);
  addressLines.forEach(al => {
    doc.text(al, left, doc.y, { width: contentWidth });
  });

  doc.y += 10;

  // Active body template (custom override vs shared template)
  const custom = letter.custom_body;
  const isCustom = custom && custom.enabled;
  const bodyConfig = isCustom ? custom : (meta.bodyTemplate || bondConfig.defaultBodyTemplate);

  // 4. Salutation
  const salutation = bodyConfig.salutation || 'Dear Sir / Madam,';
  doc.text(salutation, left, doc.y, { width: contentWidth });
  doc.y += 8;

  // 5. Subject / Heading Lines in Bold (Optional toggle)
  const tenderNo = meta.tenderNumber || letter.myRef || '';
  const bondNo = letter.bondNumber || letter.bidBondNumber || '—';
  const amountFormatted = formatCurrencyAmount(letter.amount);

  if (bodyConfig.showHeadingLines !== false) {
    doc.font(fontBold).fontSize(12);
    const line1 = bondConfig.headingLine1Template(tenderNo);
    const line2 = bondConfig.headingLine2Template(bondNo, amountFormatted);
    doc.text(line1, left, doc.y, { width: contentWidth });
    doc.y += 3;
    doc.text(line2, left, doc.y, { width: contentWidth });
    doc.y += 10;
  }

  // 6. Body Paragraphs (Editable & Justified)
  const paragraphs = Array.isArray(bodyConfig.paragraphs) && bodyConfig.paragraphs.length > 0
    ? bodyConfig.paragraphs
    : bondConfig.defaultBodyTemplate.paragraphs;

  paragraphs.forEach((p) => {
    const rawText = typeof p === 'string' ? p : p.text;
    const resolvedText = resolvePlaceholders(rawText, letter, meta, bondConfig);
    if (!resolvedText.trim()) return;

    const isBold = typeof p === 'object' && p.bold;
    doc.font(isBold ? fontBold : fontRegular).fontSize(12).text(resolvedText, left, doc.y, {
      width: contentWidth,
      align: 'justify',
      lineGap: 2.2,
      underline: typeof p === 'object' && p.underline
    });
    doc.y += 9;
  });

  // 7. Sign-off
  const closing = bodyConfig.closing || 'Thanking You.';
  const valediction = bodyConfig.valediction || 'Yours faithfully';

  doc.font(fontRegular).fontSize(12).text(closing, left, doc.y, { width: contentWidth });
  doc.y += 6;
  doc.text(valediction, left, doc.y, { width: contentWidth });
  doc.y += 3;
  doc.font(fontBold).text('Electricity Distribution Lanka (Private) Limited', left, doc.y, { width: contentWidth });

  // 3 Blank lines for signature
  doc.y += 34;

  // Signatory Name & Titles
  const sigName = meta.signatoryName || layout.defaultSignatory.name;
  const sigTitle = meta.signatoryTitle || layout.defaultSignatory.title;
  const sigDivision = meta.signatoryDivision || layout.defaultSignatory.division;

  doc.font(fontRegular).text(sigName, left, doc.y, { width: contentWidth });
  doc.font(fontBold).text(sigTitle, left, doc.y, { width: contentWidth });
  doc.font(fontBold).text(sigDivision, left, doc.y, { width: contentWidth });

  doc.y += 14;

  // 8. Copy to Bank Block
  const copyY = doc.y;
  doc.font(fontBold).fontSize(12).text(bondType === 'performance' ? 'Copy' : 'Copy:', left, copyY, { width: 45 });

  const bankLeft = left + 48;
  const bankWidth = 230;
  let bankY = copyY;

  const managerTitle = letter.copyToManagerTitle || (bondType === 'performance' ? ': The Manager' : 'The Manager');
  doc.font(fontRegular).fontSize(12).text(managerTitle, bankLeft, bankY, { width: bankWidth });
  bankY += 14;

  if (letter.bankName) {
    doc.text(letter.bankName, bankLeft, bankY, { width: bankWidth });
    bankY += 14;
  }
  if (letter.bankBranch) {
    doc.text(letter.bankBranch, bankLeft, bankY, { width: bankWidth });
    bankY += 14;
  }

  const bankAddrLines = (letter.bankAddress || '').split('\n').map(l => l.trim()).filter(Boolean);
  bankAddrLines.forEach(bal => {
    doc.text(bal, bankLeft, bankY, { width: bankWidth });
    bankY += 14;
  });

  // Right annotation beside Copy to Bank
  const annotLeft = left + 280;
  const annotWidth = 170;
  let annotY = copyY;
  doc.font(fontRegular).fontSize(11).text(bondConfig.copyNoteLine1, annotLeft, annotY, { width: annotWidth, align: 'right' });
  annotY += 14;
  doc.text(bondConfig.copyNoteLine2Format(bondNo), annotLeft, annotY, { width: annotWidth, align: 'right' });

  // Draw bottom pinned company footer
  renderCompanyFooter(doc);
}

/**
 * Generates a complete PDF stream buffer for the given letters.
 */
async function generateBondExtendPdf(lettersData, metaData) {
  return new Promise((resolve, reject) => {
    const letters = Array.isArray(lettersData) ? lettersData : [lettersData];
    const doc = new PDFDocument({
      size: 'A4',
      margins: {
        top: layout.margins.topPt,
        bottom: layout.margins.bottomPt,
        left: layout.margins.leftPt,
        right: layout.margins.rightPt
      },
      autoFirstPage: false,
      info: {
        Title: `${metaData.bondType === 'performance' ? 'Performance' : 'Bid'} Bond Extension Letter - ${metaData.tenderNumber || 'Tender'}`,
        Author: 'Electricity Distribution Lanka (Private) Limited'
      }
    });

    const buffers = [];
    doc.on('data', chunk => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', err => reject(err));

    letters.forEach((letter) => {
      doc.addPage();
      renderSingleLetter(doc, letter, metaData);
    });

    doc.end();
  });
}

module.exports = {
  generateBondExtendPdf,
  formatLetterDateLong,
  formatLetterDateDot,
  formatCurrencyAmount,
  resolvePlaceholders
};
