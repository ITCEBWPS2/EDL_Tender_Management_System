const PDFDocument = require('pdfkit');
const layout = require('../config/becLetterConfig');
const { formatBecMember } = require('./becMemberFormatter');
const { formatClosingTimeForVariant } = require('./becBidParagraph');

/**
 * Parses a Date object or ISO string without timezone shifting for date-only (YYYY-MM-DD) values.
 */
function parseCalendarDate(dateVal) {
  if (!dateVal) return null;
  if (typeof dateVal === 'string') {
    const trimmed = dateVal.trim();
    const dateOnlyMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z?)?$/);
    if (dateOnlyMatch) {
      const y = parseInt(dateOnlyMatch[1], 10);
      const m = parseInt(dateOnlyMatch[2], 10);
      const d = parseInt(dateOnlyMatch[3], 10);
      return new Date(y, m - 1, d);
    }
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return null;
    if (
      dateVal.getUTCHours() === 0 &&
      dateVal.getUTCMinutes() === 0 &&
      dateVal.getUTCSeconds() === 0 &&
      dateVal.getUTCMilliseconds() === 0
    ) {
      return new Date(dateVal.getUTCFullYear(), dateVal.getUTCMonth(), dateVal.getUTCDate());
    }
    return dateVal;
  }
  const parsed = new Date(dateVal);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a Date object or ISO string to e.g. "September 30, 2026"
 */
function formatLongDate(dateVal) {
  if (!dateVal) return '';
  const d = parseCalendarDate(dateVal);
  if (!d) return String(dateVal);
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/**
 * Formats a date to "dd.mm.yyyy"
 */
function formatDotDate(dateVal) {
  if (!dateVal) return '';
  const d = parseCalendarDate(dateVal);
  if (!d) return String(dateVal);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

/**
 * Computes weekday name from date
 */
function getWeekday(dateVal) {
  if (!dateVal) return '';
  const d = parseCalendarDate(dateVal);
  if (!d) return '';
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[d.getDay()];
}

/**
 * Clean text replacement helper that prevents dangling words, prepositions, or punctuation.
 */
function replacePlaceholdersInText(text, data) {
  if (!text || typeof text !== 'string') return '';
  const paperDateStr = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate);
  const emailedDateStr = data.emailedDateFormatted || formatDotDate(data.emailedDate);
  const closingDateStr = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate);
  const closingTimeStr = formatClosingTimeForVariant(data.closingTime, data.bidCallingVariant);
  const closingDayStr = data.closingDay || data.closingWeekday || getWeekday(data.bidClosingDate);
  const reportDueDateStr = data.reportDueDateFormatted || formatDotDate(data.reportDueDate);

  let res = text;

  // 1. Specialized handling of notice sentence with date/time
  if (!closingDateStr && !closingTimeStr) {
    res = res.replace(/and the bids will be closed at \{closingTime\} on \{closingDay\} \{bidClosingDate\}\.?/gi, '');
    res = res.replace(/the bids will be closed at \{closingTime\} on \{closingDay\} \{bidClosingDate\}\.?/gi, '');
  } else if (!closingDateStr) {
    res = res.replace(/at \{closingTime\} on \{closingDay\} \{bidClosingDate\}/gi, `at ${closingTimeStr}`);
    res = res.replace(/on \{closingDay\} \{bidClosingDate\}/gi, '');
    res = res.replace(/at \{closingTime\} on \{bidClosingDate\}/gi, `at ${closingTimeStr}`);
  }

  if (!paperDateStr) {
    res = res.replace(/Paper notice published on \{paperNoticeDate\} and the bids/gi, 'The bids');
    res = res.replace(/published on \{paperNoticeDate\}/gi, '');
  }

  // 2. Report due date sentence handling
  if (!reportDueDateStr) {
    res = res.replace(/, on or before \{reportDueDate\}\./gi, ' under confidential cover.');
    res = res.replace(/on or before \{reportDueDate\}\./gi, '');
  }

  const formattedChairman = formatBecMember({
    name: data.chairmanName,
    designation: data.chairmanDesignation,
    unit: data.chairmanUnit
  });

  // 3. Normal replacements
  res = res
    .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
    .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
    .replace(/\{bidClosingDate\}/g, closingDateStr || '')
    .replace(/\{closingTime\}/g, closingTimeStr || '')
    .replace(/\{closingDay\}/g, closingDayStr || '')
    .replace(/\{paperNoticeDate\}/g, paperDateStr || '')
    .replace(/\{emailedDate\}/g, emailedDateStr || '')
    .replace(/\{reportDueDate\}/g, reportDueDateStr || '')
    .replace(/\{chairman\}/g, formattedChairman)
    .replace(/\{chairmanName\}/g, data.chairmanName || '')
    .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
    .replace(/\{chairmanUnit\}/g, data.chairmanUnit || '')
    .replace(/\{unitName\}/g, data.unitName || '');

  // 4. Remove unparsed curly placeholders
  res = res.replace(/\{[a-zA-Z0-9_-]+\}/g, '');

  // 5. Clean up any dangling prepositions before periods and double spaces
  res = res.replace(/\s+on\s*\./g, '.');
  res = res.replace(/\s+at\s*\./g, '.');
  res = res.replace(/\s+before\s*\./g, '.');
  res = res.replace(/\s+\./g, '.');
  res = res.replace(/[ \t]{2,}/g, ' ');
  return res.trim();
}

/**
 * Filter and extract active committee members formatted as "Name - Designation (Unit)"
 */
function getNormalizedMembers(data) {
  const rawSlots = [
    { name: (data.member1Name || '').trim(), designation: (data.member1Designation || '').trim(), unit: (data.member1Unit || '').trim() },
    { name: (data.member2Name || '').trim(), designation: (data.member2Designation || '').trim(), unit: (data.member2Unit || '').trim() },
    { name: (data.member3Name || '').trim(), designation: (data.member3Designation || '').trim(), unit: (data.member3Unit || '').trim() }
  ];
  return rawSlots
    .filter(m => Boolean(m.name))
    .map(m => ({
      name: m.name,
      desig: m.designation,
      unit: m.unit,
      formatted: formatBecMember(m)
    }));
}

/**
 * Renders the letter on a PDFDocument instance given layout and scaling parameters.
 * Returns the final doc.y position or number of pages generated.
 */
function renderLetterContent(doc, data, params) {
  const { fontSize, lineGap, pSpacing, spaceNeededForSig } = params;
  const left = layout.margins.leftPt;
  const right = layout.pageSize.widthPt - layout.margins.rightPt;
  const contentWidth = right - left;
  const bottomLimit = layout.pageSize.heightPt - layout.margins.bottomPt;

  const fontRegular = layout.typography.pdfFontRegular;
  const fontBold = layout.typography.pdfFontBold;

  doc.fontSize(fontSize).font(fontRegular);

  // 1. Office Address Block
  const officeLines = Array.isArray(data.officeAddress) && data.officeAddress.length > 0
    ? data.officeAddress.filter(l => l && String(l).trim())
    : layout.officeAddress;

  officeLines.forEach(line => {
    doc.font(fontRegular).text(line, left, doc.y, { lineGap: 1.5, width: contentWidth });
  });

  doc.y += pSpacing * 0.9;

  // 2. Date
  const letterDateFormatted = data.letterDateLong || formatLongDate(data.letterDate);
  doc.font(fontRegular).text(`Date: ${letterDateFormatted}`, left, doc.y, { lineGap: 1.5, width: contentWidth });

  doc.y += pSpacing * 0.9;

  // 3. My No:
  const refNo = data.referenceNo || layout.defaultReferenceNo;
  doc.font(fontRegular).text(`My No: ${refNo}`, left, doc.y, { lineGap: 1.5, width: contentWidth });

  doc.y += pSpacing * 0.9;

  // 4. Chairman block ("Name - Designation (Unit)")
  const chairmanFormatted = formatBecMember({
    name: data.chairmanName,
    designation: data.chairmanDesignation,
    unit: data.chairmanUnit
  });
  if (chairmanFormatted) {
    doc.font(fontRegular).text(chairmanFormatted, left, doc.y, { lineGap: 1.5, width: contentWidth });
  }

  doc.y += pSpacing * 1.0;

  // 5. Subject Block (Bold)
  const subjectLine1 = (data.subjectLine1 || 'Appointment of Bid Evaluation Committee').trim();
  const subjectLine2 = data.subjectLine2 !== undefined ? data.subjectLine2.trim() : `Tender for ${data.tenderDescription || ''}`.trim();
  const tenderNoLine = `Tender No. ${data.tenderNumber || ''}`.trim();

  doc.font(fontBold).text(subjectLine1, left, doc.y, { lineGap: 2.0, width: contentWidth });
  if (subjectLine2) {
    doc.text(subjectLine2, left, doc.y, { lineGap: 2.0, width: contentWidth });
  }
  doc.text(tenderNoLine, left, doc.y, { lineGap: 2.0, width: contentWidth });

  // Horizontal rule under subject - spans printable width only
  doc.y += 3.5;
  const ruleY = doc.y;
  doc.moveTo(left, ruleY).lineTo(right, ruleY).lineWidth(0.75).stroke('#000000');
  doc.y = ruleY + (pSpacing * 0.9);

  // Members list
  const members = getNormalizedMembers(data);

  // 6. Body Paragraphs
  const bodyParagraphs = Array.isArray(data.bodyParagraphs) && data.bodyParagraphs.length > 0
    ? data.bodyParagraphs
    : null;

  if (bodyParagraphs) {
    const memberIndent = 24;
    const spaceMap = layout.spacing?.spaceAfterMapPt || { none: 0, small: 6, normal: 12, large: 18 };
    const ratio = pSpacing / 12;
    bodyParagraphs.forEach(p => {
      const blockAfter = p.spaceAfter && spaceMap[p.spaceAfter] !== undefined
        ? spaceMap[p.spaceAfter] * ratio
        : pSpacing;
      if (p.type === 'membersBlock') {
        if (data.showMembersBlock !== false && members.length > 0) {
          members.forEach(m => {
            doc.font(fontRegular).text(m.formatted, left + memberIndent, doc.y, {
              lineGap: 0,
              width: contentWidth - memberIndent
            });
          });
          doc.y += blockAfter;
        }
      } else {
        const rawText = replacePlaceholdersInText(p.text, data);
        if (rawText.trim()) {
          const fontToUse = p.bold ? fontBold : fontRegular;
          doc.font(fontToUse).text(rawText, left, doc.y, {
            align: 'justify',
            lineGap: lineGap,
            underline: Boolean(p.underline),
            width: contentWidth
          });
          doc.y += blockAfter;
        }
      }
    });
  } else {
    // Standard default paragraphs
    doc.font(fontRegular).text(
      'You are here by appointed to serve as the Chairman of the BEC in respect of the above bid.',
      left,
      doc.y,
      { align: 'justify', lineGap: lineGap, width: contentWidth }
    );
    doc.y += pSpacing;

    if (data.showMembersBlock !== false && members.length > 0) {
      const memberIndent = 24;
      doc.text('The other members of the BEC are as follows:', left, doc.y, { lineGap: lineGap, width: contentWidth });
      doc.y += 4;
      members.forEach(m => {
        doc.text(m.formatted, left + memberIndent, doc.y, {
          lineGap: lineGap * 0.8,
          width: contentWidth - memberIndent
        });
      });
      doc.y += pSpacing;
    }

    const paperDateStr = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate);
    const closingTimeStr = data.closingTime ? String(data.closingTime).trim() : layout.defaultClosingTime;
    const closingWeekday = data.closingWeekday || getWeekday(data.bidClosingDate);
    const closingDateStr = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate);

    let noticeSentence = '';
    if (paperDateStr && closingDateStr) {
      noticeSentence = `Paper notice published on ${paperDateStr} and the bids will be closed at ${closingTimeStr} on ${closingWeekday} ${closingDateStr}.`;
    } else if (closingDateStr) {
      noticeSentence = `The bids will be closed at ${closingTimeStr} on ${closingWeekday} ${closingDateStr}.`;
    } else if (closingTimeStr) {
      noticeSentence = `The bids will be closed at ${closingTimeStr}.`;
    }

    if (noticeSentence) {
      doc.text(noticeSentence, left, doc.y, { align: 'justify', lineGap: lineGap, width: contentWidth });
      doc.y += pSpacing;
    }

    const reportDueDateStr = data.reportDueDateFormatted || formatDotDate(data.reportDueDate);
    if (reportDueDateStr) {
      doc.font(fontRegular).text(
        'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover, on or before ',
        left,
        doc.y,
        { continued: true, lineGap: lineGap, width: contentWidth }
      );
      doc.font(fontBold).text(`${reportDueDateStr}.`, { continued: false, lineGap: lineGap });
    } else {
      doc.font(fontRegular).text(
        'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover.',
        left,
        doc.y,
        { lineGap: lineGap, width: contentWidth }
      );
    }
    doc.y += pSpacing * 1.1;
  }

  // Check if signature + footer + copy to block fits on the current page
  // Keep together rule: if doc.y + spaceNeededForSig > bottomLimit, flow naturally to page 2
  if (doc.y + spaceNeededForSig > bottomLimit) {
    doc.addPage();
  }

  // 7. Signatory Block (36pt / 24pt space above for signature, tight lines)
  const sigGap = params.signatureBeforePt ?? layout.spacing?.signatureBeforePt ?? 36;
  const refGap = params.footerRefBeforePt ?? layout.spacing?.footerRefBeforePt ?? 12;
  const copyGap = params.copyToBeforePt ?? layout.spacing?.copyToBeforePt ?? 12;

  doc.y += sigGap;
  doc.font(fontRegular).text(data.signatoryName || layout.defaultSignatoryName, left, doc.y, { lineGap: 0, width: contentWidth });
  doc.font(fontBold).text(data.signatoryTitle || layout.defaultSignatoryTitle, left, doc.y, { lineGap: 0, width: contentWidth });
  doc.font(fontBold).text(`(${data.signatoryOffice || layout.defaultSignatoryOffice})`, left, doc.y, { lineGap: 0, width: contentWidth });

  doc.y += refGap;

  // 8. Footer Reference
  doc.font(fontRegular).text(data.footerRef || layout.defaultFooterRef, left, doc.y, { lineGap: 0, width: contentWidth });

  doc.y += copyGap;

  // 9. Copy To Block (Keep together with members cleanly formatted)
  if (data.copyToText && data.copyToText.trim()) {
    const copyLines = data.copyToText.trim().split('\n').filter(Boolean);
    copyLines.forEach(l => {
      doc.font(fontRegular).text(l, left, doc.y, { lineGap: 2.0, width: contentWidth });
    });
  } else if (members.length > 0) {
    const copyColWidth = 65;
    const copyStartY = doc.y;
    doc.font(fontRegular).text('Copy to :', left, copyStartY, { lineGap: 2.0, width: copyColWidth });
    doc.y = copyStartY;
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      doc.text(m.formatted, left + copyColWidth, doc.y, {
        lineGap: 2.0,
        width: contentWidth - copyColWidth
      });
    }
  }

  // 10. BEC Letter Contact Footer (pinned to bottom of page, full text width)
  const footerHeight = 22;
  const bottomMargin = layout.margins.bottomPt;
  const pageHeight = layout.pageSize.heightPt;
  const footerTargetY = pageHeight - bottomMargin - footerHeight;

  if (doc.y > footerTargetY) {
    doc.addPage();
  }

  const footerCfg = layout.contactFooter || {
    tel: '(+94 11) 2880600',
    fax: '(+94 11) 2880694',
    email: 'director.wps2@edl.lk',
    borderColor: '#7A1F2B'
  };
  const borderColor = footerCfg.borderColor || '#7A1F2B';

  // Top maroon horizontal line (1pt)
  doc.strokeColor(borderColor).lineWidth(1);
  doc.moveTo(left, footerTargetY).lineTo(left + contentWidth, footerTargetY).stroke();

  // Single row of text: Tel (left), Fax (center), e-Mail (right) in Times-Roman 11pt black
  const textY = footerTargetY + 4;
  doc.fillColor('#000000').font(fontRegular).fontSize(layout.typography.fontSizePt || 11);
  doc.text(`Tel: ${footerCfg.tel}`, left, textY, { width: contentWidth, align: 'left', lineBreak: false });
  doc.text(`Fax: ${footerCfg.fax}`, left, textY, { width: contentWidth, align: 'center', lineBreak: false });
  doc.text(`e-Mail: ${footerCfg.email}`, left, textY, { width: contentWidth, align: 'right', lineBreak: false });

  // Bottom maroon horizontal line (1pt)
  const bottomLineY = footerTargetY + 18;
  doc.strokeColor(borderColor).lineWidth(1);
  doc.moveTo(left, bottomLineY).lineTo(left + contentWidth, bottomLineY).stroke();
  doc.strokeColor('#000000');
}

/**
 * Generates BEC Appointment Letter PDF with exact A4 portrait dimensions and adaptive 1-page fit
 */
function generateBecLetterPdf(data) {
  return new Promise((resolve, reject) => {
    try {
      const margins = {
        top: layout.margins.topPt,       // 20mm = 56.69pt
        bottom: layout.margins.bottomPt, // 20mm = 56.69pt
        left: layout.margins.leftPt,     // 25mm = 70.87pt
        right: layout.margins.rightPt    // 22mm = 62.36pt
      };

      // Calculate number of members and copy-to lines to estimate signature area height
      const members = getNormalizedMembers(data);
      const copyToLineCount = data.copyToText
        ? data.copyToText.trim().split('\n').filter(Boolean).length
        : Math.max(1, members.length);

      // Signature block (~45pt) + footerRef (~18pt) + copy-to header & lines (~16pt * lines) = ~120 - 150pt
      const spaceNeededForSig = 75 + (copyToLineCount * 16);

      // Strategy for fitting on 1 page at 11pt (reduction order: sig 36->24, gaps 12->10):
      const basePt = layout.typography.fontSizePt || 11;
      const paramCandidates = [
        { fontSize: basePt, lineGap: 1.65, pSpacing: 12.0, signatureBeforePt: 36, footerRefBeforePt: 12, copyToBeforePt: 12, spaceNeededForSig },
        { fontSize: basePt, lineGap: 1.5, pSpacing: 12.0, signatureBeforePt: 24, footerRefBeforePt: 12, copyToBeforePt: 12, spaceNeededForSig },
        { fontSize: basePt, lineGap: 1.2, pSpacing: 10.0, signatureBeforePt: 24, footerRefBeforePt: 10, copyToBeforePt: 10, spaceNeededForSig },
        { fontSize: basePt, lineGap: 0.8, pSpacing: 8.0, signatureBeforePt: 20, footerRefBeforePt: 8, copyToBeforePt: 8, spaceNeededForSig }
      ];

      // Measure using dry-runs to pick the optimal 1-page candidate
      let chosenParams = paramCandidates[0];

      for (let i = 0; i < paramCandidates.length; i++) {
        const candidate = paramCandidates[i];
        let pageCount = 0;
        const testDoc = new PDFDocument({
          size: [layout.pageSize.widthPt, layout.pageSize.heightPt], // Exact A4 595.28 x 841.89
          margins
        });
        testDoc.on('page', () => { pageCount++; });
        renderLetterContent(testDoc, data, candidate);
        testDoc.end();

        // If testDoc generated only 1 page (or pageCount is 0 / 1), this candidate fits!
        if (pageCount <= 1) {
          chosenParams = candidate;
          break;
        }
        // If even the smallest candidate didn't fit on 1 page, fallback to 11pt with natural 2-page flow
        if (i === paramCandidates.length - 1) {
          chosenParams = paramCandidates[3]; // 11pt
        }
      }

      // Generate the final PDF with the chosen parameters
      const doc = new PDFDocument({
        size: [layout.pageSize.widthPt, layout.pageSize.heightPt], // Exact A4 595.28 x 841.89
        margins,
        info: {
          Title: `BEC Appointment Letter - ${data.tenderNumber || 'Tender'}`,
          Author: 'Electricity Distribution Lanka (Private) Limited',
          Subject: 'Appointment of Bid Evaluation Committee'
        }
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      renderLetterContent(doc, data, chosenParams);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateBecLetterPdf,
  formatLongDate,
  formatDotDate,
  getWeekday
};
