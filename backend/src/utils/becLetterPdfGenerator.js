const PDFDocument = require('pdfkit');
const layout = require('../config/becLetterConfig');

/**
 * Formats a Date object or ISO string to e.g. "September 30, 2026"
 */
function formatLongDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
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
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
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
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[d.getDay()];
}

/**
 * Clean text replacement helper that prevents dangling words, prepositions, or punctuation.
 */
function replacePlaceholdersInText(text, data) {
  if (!text || typeof text !== 'string') return '';
  const paperDateStr = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate);
  const closingDateStr = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate);
  const closingTimeStr = data.closingTime ? String(data.closingTime).trim() : layout.defaultClosingTime;
  const closingDayStr = data.closingWeekday || getWeekday(data.bidClosingDate);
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

  // 3. Normal replacements
  res = res
    .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
    .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
    .replace(/\{bidClosingDate\}/g, closingDateStr || '')
    .replace(/\{closingTime\}/g, closingTimeStr || '')
    .replace(/\{closingDay\}/g, closingDayStr || '')
    .replace(/\{paperNoticeDate\}/g, paperDateStr || '')
    .replace(/\{reportDueDate\}/g, reportDueDateStr || '')
    .replace(/\{chairmanName\}/g, data.chairmanName || '')
    .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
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
 * Filter and extract active committee members without empty strings or dangling dashes
 */
function getNormalizedMembers(data) {
  const members = [];
  const m1Name = (data.member1Name || '').trim();
  const m1Desig = (data.member1Designation || '').trim();
  if (m1Name || m1Desig) {
    members.push({ name: m1Name, desig: m1Desig });
  }

  const m2Name = (data.member2Name || '').trim();
  const m2Desig = (data.member2Designation || '').trim();
  if (m2Name || m2Desig) {
    members.push({ name: m2Name, desig: m2Desig });
  }

  const m3Name = (data.member3Name || '').trim();
  const m3Desig = (data.member3Designation || '').trim();
  if (m3Name || m3Desig) {
    members.push({ name: m3Name, desig: m3Desig });
  }
  return members;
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

  // 4. Chairman Name & Designation (skip empty lines)
  if (data.chairmanName && data.chairmanName.trim()) {
    doc.font(fontRegular).text(data.chairmanName.trim(), left, doc.y, { lineGap: 1.5, width: contentWidth });
  }
  if (data.chairmanDesignation && data.chairmanDesignation.trim()) {
    doc.font(fontRegular).text(data.chairmanDesignation.trim(), left, doc.y, { lineGap: 1.5, width: contentWidth });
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
    bodyParagraphs.forEach(p => {
      if (p.type === 'membersBlock') {
        if (data.showMembersBlock !== false && members.length > 0) {
          members.forEach(m => {
            const desigPart = m.desig ? `${m.desig}   - ` : '';
            const memberLine = `        ${desigPart}${m.name}`;
            doc.font(fontRegular).text(memberLine, left, doc.y, { lineGap: lineGap * 0.8, width: contentWidth });
          });
          doc.y += pSpacing * 0.8;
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
          doc.y += pSpacing;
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
      doc.text('The other members of the BEC are as follows:', left, doc.y, { lineGap: lineGap, width: contentWidth });
      doc.y += 4;
      members.forEach(m => {
        const desigPart = m.desig ? `${m.desig}   - ` : '';
        const memberLine = `        ${desigPart}${m.name}`;
        doc.text(memberLine, left, doc.y, { lineGap: lineGap * 0.8, width: contentWidth });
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

  // 7. Signatory Block (Keep together)
  doc.y += pSpacing * 0.6;
  doc.font(fontRegular).text(data.signatoryName || layout.defaultSignatoryName, left, doc.y, { lineGap: 1.5, width: contentWidth });
  doc.font(fontBold).text(data.signatoryTitle || layout.defaultSignatoryTitle, left, doc.y, { lineGap: 1.5, width: contentWidth });
  doc.font(fontBold).text(`(${data.signatoryOffice || layout.defaultSignatoryOffice})`, left, doc.y, { lineGap: 1.5, width: contentWidth });

  doc.y += pSpacing * 0.9;

  // 8. Footer Reference
  doc.font(fontRegular).text(data.footerRef || layout.defaultFooterRef, left, doc.y, { lineGap: 1.5, width: contentWidth });

  doc.y += pSpacing * 0.9;

  // 9. Copy To Block (Keep together with members cleanly formatted)
  if (data.copyToText && data.copyToText.trim()) {
    const copyLines = data.copyToText.trim().split('\n').filter(Boolean);
    copyLines.forEach(l => {
      doc.font(fontRegular).text(l, left, doc.y, { lineGap: 2.0, width: contentWidth });
    });
  } else if (members.length > 0) {
    doc.font(fontRegular).text('Copy to :   ', left, doc.y, { continued: true, lineGap: 2.0, width: contentWidth });
    const firstM = members[0];
    const firstLine = firstM.desig ? `${firstM.name} – ${firstM.desig}` : firstM.name;
    doc.text(firstLine, { lineGap: 2.0, width: contentWidth });

    for (let i = 1; i < members.length; i++) {
      const m = members[i];
      const mLine = m.desig ? `${m.name} – ${m.desig}` : m.name;
      doc.text(`            ${mLine}`, left, doc.y, { lineGap: 2.0, width: contentWidth });
    }
  }

  // 10. Official Office / Company Footer Block
  // Height reserved for footer is ~55pt.
  // Pinned to the bottom of the page (12-15mm above the bottom edge, just above layout.margins.bottomPt).
  const footerHeight = 55;
  const bottomMargin = layout.margins.bottomPt;
  const pageHeight = layout.pageSize.heightPt;
  const footerTargetY = pageHeight - bottomMargin - footerHeight;

  // If content exceeded the footer start area, add a new page for footer or let it flow
  if (doc.y > footerTargetY) {
    doc.addPage();
  }
  doc.y = footerTargetY;

  // Horizontal divider rule
  doc.strokeColor('#64748b').lineWidth(0.5);
  doc.moveTo(left, doc.y).lineTo(left + contentWidth, doc.y).stroke();
  doc.strokeColor('#000000'); // reset
  doc.y += 6;

  const footerData = layout.companyFooter || {
    line1: 'Office of the Director (Western Province South II)',
    line2: 'Electricity Distribution Lanka (Private) Limited',
    line3: '01st Floor, No.644, Sri Jayawardhanapura Mawatha, Ethulkotte, Sri Lanka',
    line4: 'Tele: +94 11 288 0600 / Fax: +94 11 288 0694  |  Website: www.edl.lk',
    line5: 'Company registration number: PV00338637'
  };

  // Footer lines centered and small (8-8.5pt)
  doc.font(fontBold).fontSize(8.5).text(footerData.line1, left, doc.y, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.5
  });
  doc.font(fontRegular).fontSize(8).text(footerData.line2, left, doc.y, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.5
  });
  doc.text(footerData.line3, left, doc.y, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.5
  });
  doc.text(footerData.line4, left, doc.y, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.5
  });
  doc.text(footerData.line5, left, doc.y, {
    align: 'center',
    width: contentWidth,
    lineGap: 1.5
  });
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

      // Strategy for fitting on 1 page:
      // Try parameter configurations in order:
      // 1. Standard: 12pt, lineGap 3.6, pSpacing 7
      // 2. Tighter spacing: 12pt, lineGap 3.0, pSpacing 5.5
      // 3. Compact: 11.5pt, lineGap 2.8, pSpacing 4.8
      // 4. Compact 11pt: 11pt, lineGap 2.5, pSpacing 4.2
      // 5. Min 10.5pt: 10.5pt, lineGap 2.3, pSpacing 3.8
      // If it still doesn't fit on 1 page with 10.5pt, let it flow to page 2 naturally with 11pt.
      const paramCandidates = [
        { fontSize: 12, lineGap: 3.6, pSpacing: 7.0, spaceNeededForSig },
        { fontSize: 12, lineGap: 3.0, pSpacing: 5.5, spaceNeededForSig },
        { fontSize: 11.5, lineGap: 2.8, pSpacing: 4.8, spaceNeededForSig },
        { fontSize: 11.0, lineGap: 2.5, pSpacing: 4.2, spaceNeededForSig },
        { fontSize: 10.5, lineGap: 2.3, pSpacing: 3.8, spaceNeededForSig }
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
