const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  UnderlineType,
  BorderStyle,
  PageOrientation,
  Footer
} = require('docx');
const layout = require('../config/becLetterConfig');
const { formatLongDate, formatDotDate, getWeekday } = require('./becLetterPdfGenerator');

/**
 * Clean text replacement helper matching PDF generator rules
 */
function replacePlaceholdersInText(text, data) {
  if (!text || typeof text !== 'string') return '';
  const paperDateStr = data.paperNoticeDateFormatted || formatDotDate(data.paperNoticeDate);
  const closingDateStr = data.bidClosingDateFormatted || formatDotDate(data.bidClosingDate);
  const closingTimeStr = data.closingTime ? String(data.closingTime).trim() : layout.defaultClosingTime;
  const closingDayStr = data.closingWeekday || getWeekday(data.bidClosingDate);
  const reportDueDateStr = data.reportDueDateFormatted || formatDotDate(data.reportDueDate);

  let res = text;

  // 1. Notice sentence with date/time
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

  // 2. Report due date sentence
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

  // 4. Clean unparsed curly braces
  res = res.replace(/\{[a-zA-Z0-9_-]+\}/g, '');

  // 5. Clean up dangling prepositions before periods and double spaces
  res = res.replace(/\s+on\s*\./g, '.');
  res = res.replace(/\s+at\s*\./g, '.');
  res = res.replace(/\s+before\s*\./g, '.');
  res = res.replace(/\s+\./g, '.');
  res = res.replace(/[ \t]{2,}/g, ' ');
  return res.trim();
}

/**
 * Filter and extract active committee members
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
 * Generates BEC Appointment Letter DOCX
 * Exact A4 portrait (11906 x 16838 twips) with margins:
 * Top 1134 twips (20mm), Bottom 1134 twips (20mm), Left 1417 twips (25mm), Right 1247 twips (22mm).
 * Font: Times New Roman 12pt (24 half-pts), line spacing 276 (1.15), paragraph spacing after 120 twips.
 */
async function generateBecLetterDocx(data) {
  const fontName = layout.typography.fontFamily;
  const normalSize = 22; // 11pt in half-points to comfortably guarantee 1 page
  const lineSpacing = 240; // Single line spacing (240 in 240ths of a pt)
  const pSpacingAfter = 60; // 3pt spacing after paragraph

  const officeLines = Array.isArray(data.officeAddress) && data.officeAddress.length > 0
    ? data.officeAddress.filter(l => l && String(l).trim())
    : layout.officeAddress;

  const paragraphs = [];

  // 1. Office address block
  officeLines.forEach((line, idx) => {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 0, after: idx === officeLines.length - 1 ? pSpacingAfter : 30, line: lineSpacing },
        children: [
          new TextRun({
            text: line,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  });

  // 2. Date
  const letterDateFormatted = data.letterDateLong || formatLongDate(data.letterDate);
  paragraphs.push(
    new Paragraph({
      spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
      children: [
        new TextRun({
          text: `Date: ${letterDateFormatted}`,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 3. My No:
  const refNo = data.referenceNo || layout.defaultReferenceNo;
  paragraphs.push(
    new Paragraph({
      spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
      children: [
        new TextRun({
          text: `My No: ${refNo}`,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 4. Chairman Name & Designation (only if provided, no dangling empty lines)
  if (data.chairmanName && data.chairmanName.trim()) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 40, after: data.chairmanDesignation && data.chairmanDesignation.trim() ? 30 : pSpacingAfter, line: lineSpacing },
        children: [
          new TextRun({
            text: data.chairmanName.trim(),
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  }
  if (data.chairmanDesignation && data.chairmanDesignation.trim()) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 0, after: pSpacingAfter, line: lineSpacing },
        children: [
          new TextRun({
            text: data.chairmanDesignation.trim(),
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  }

  // 5. Subject Block (Bold, keepTogether)
  const subjectLine1 = (data.subjectLine1 || 'Appointment of Bid Evaluation Committee').trim();
  const subjectLine2 = data.subjectLine2 !== undefined ? data.subjectLine2.trim() : `Tender for ${data.tenderDescription || ''}`.trim();
  const tenderNoLine = `Tender No. ${data.tenderNumber || ''}`.trim();

  const subjectRuns = [
    new TextRun({ text: subjectLine1, bold: true, font: fontName, size: normalSize })
  ];
  if (subjectLine2) {
    subjectRuns.push(new TextRun({ break: 1, text: subjectLine2, bold: true, font: fontName, size: normalSize }));
  }
  subjectRuns.push(new TextRun({ break: 1, text: tenderNoLine, bold: true, font: fontName, size: normalSize }));

  paragraphs.push(
    new Paragraph({
      spacing: { before: 60, after: 80, line: lineSpacing },
      keepNext: true,
      keepLines: true,
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 6,
          color: '000000',
          space: 4
        }
      },
      children: subjectRuns
    })
  );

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
          members.forEach((m, mIdx) => {
            const desigPart = m.desig ? `${m.desig}   - ` : '';
            const memberText = `${desigPart}${m.name}`;
            paragraphs.push(
              new Paragraph({
                spacing: { before: 20, after: mIdx === members.length - 1 ? pSpacingAfter : 30, line: lineSpacing },
                indent: { left: 720 },
                keepLines: true,
                children: [
                  new TextRun({
                    text: memberText,
                    font: fontName,
                    size: normalSize
                  })
                ]
              })
            );
          });
        }
      } else {
        const rawText = replacePlaceholdersInText(p.text, data);
        if (rawText.trim()) {
          paragraphs.push(
            new Paragraph({
              alignment: AlignmentType.JUSTIFIED,
              spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
              children: [
                new TextRun({
                  text: rawText,
                  bold: Boolean(p.bold),
                  underline: p.underline ? { type: UnderlineType.SINGLE } : undefined,
                  font: fontName,
                  size: normalSize
                })
              ]
            })
          );
        }
      }
    });
  } else {
    // Default standard paragraphs
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
        children: [
          new TextRun({
            text: 'You are here by appointed to serve as the Chairman of the BEC in respect of the above bid.',
            font: fontName,
            size: normalSize
          })
        ]
      })
    );

    if (data.showMembersBlock !== false && members.length > 0) {
      paragraphs.push(
        new Paragraph({
          spacing: { before: 40, after: 40, line: lineSpacing },
          keepNext: true,
          children: [
            new TextRun({
              text: 'The other members of the BEC are as follows:',
              font: fontName,
              size: normalSize
            })
          ]
        })
      );

      members.forEach((m, mIdx) => {
        const desigPart = m.desig ? `${m.desig}   - ` : '';
        const memberText = `${desigPart}${m.name}`;
        paragraphs.push(
          new Paragraph({
            spacing: { before: 20, after: mIdx === members.length - 1 ? pSpacingAfter : 30, line: lineSpacing },
            indent: { left: 720 },
            keepLines: true,
            children: [
              new TextRun({
                text: memberText,
                font: fontName,
                size: normalSize
              })
            ]
          })
        );
      });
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
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
          children: [
            new TextRun({
              text: noticeSentence,
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    }

    const reportDueDateStr = data.reportDueDateFormatted || formatDotDate(data.reportDueDate);
    if (reportDueDateStr) {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { before: 40, after: pSpacingAfter * 1.2, line: lineSpacing },
          children: [
            new TextRun({
              text: 'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover, on or before ',
              font: fontName,
              size: normalSize
            }),
            new TextRun({
              text: `${reportDueDateStr}.`,
              bold: true,
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    } else {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { before: 40, after: pSpacingAfter * 1.2, line: lineSpacing },
          children: [
            new TextRun({
              text: 'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover.',
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    }
  }

  // 7. Signatory Block (keepTogether with keepNext & keepLines)
  paragraphs.push(
    new Paragraph({
      spacing: { before: 80, after: 20, line: lineSpacing },
      keepNext: true,
      keepLines: true,
      children: [
        new TextRun({
          text: data.signatoryName || layout.defaultSignatoryName,
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 0, after: 20, line: lineSpacing },
      keepNext: true,
      keepLines: true,
      children: [
        new TextRun({
          text: data.signatoryTitle || layout.defaultSignatoryTitle,
          bold: true,
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 0, after: pSpacingAfter, line: lineSpacing },
      keepNext: true,
      keepLines: true,
      children: [
        new TextRun({
          text: `(${data.signatoryOffice || layout.defaultSignatoryOffice})`,
          bold: true,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 8. Footer Reference
  paragraphs.push(
    new Paragraph({
      spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
      keepNext: true,
      keepLines: true,
      children: [
        new TextRun({
          text: data.footerRef || layout.defaultFooterRef,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 9. Copy To Block (keepLines, borderless table or tab stops no wider than 9242 twips)
  if (data.copyToText && data.copyToText.trim()) {
    const copyLines = data.copyToText.trim().split('\n').filter(Boolean);
    copyLines.forEach((cLine, idx) => {
      paragraphs.push(
        new Paragraph({
          spacing: { before: idx === 0 ? 40 : 20, after: idx === copyLines.length - 1 ? 0 : 20, line: lineSpacing },
          keepLines: true,
          children: [
            new TextRun({
              text: cLine,
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    });
  } else if (members.length > 0) {
    const firstM = members[0];
    const firstLine = firstM.desig ? `${firstM.name} – ${firstM.desig}` : firstM.name;
    paragraphs.push(
      new Paragraph({
        spacing: { before: 40, after: 20, line: lineSpacing },
        keepLines: true,
        children: [
          new TextRun({
            text: 'Copy to :   ',
            font: fontName,
            size: normalSize
          }),
          new TextRun({
            text: firstLine,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );

    for (let i = 1; i < members.length; i++) {
      const m = members[i];
      const mLine = m.desig ? `${m.name} – ${m.desig}` : m.name;
      paragraphs.push(
        new Paragraph({
          spacing: { before: 20, after: i === members.length - 1 ? 0 : 20, line: lineSpacing },
          indent: { left: 900 },
          keepLines: true,
          children: [
            new TextRun({
              text: mLine,
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    }
  }

  // 10. Official Office / Company Footer Block defined as docx Footer
  const footerData = layout.companyFooter || {
    line1: 'Office of the Director (Western Province South II)',
    line2: 'Electricity Distribution Lanka (Private) Limited',
    line3: '01st Floor, No.644, Sri Jayawardhanapura Mawatha, Ethulkotte, Sri Lanka',
    line4: 'Tele: +94 11 288 0600 / Fax: +94 11 288 0694  |  Website: www.edl.lk',
    line5: 'Company registration number: PV00338637'
  };

  const sectionFooter = new Footer({
    children: [
      new Paragraph({
        spacing: { before: 0, after: 30, line: 240 },
        border: {
          top: {
            color: '94A3B8',
            space: 6,
            style: BorderStyle.SINGLE,
            size: 6
          }
        },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: footerData.line1,
            bold: true,
            font: fontName,
            size: 18 // 9pt
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 10, after: 10, line: 240 },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: footerData.line2,
            font: fontName,
            size: 16 // 8pt
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 10, after: 10, line: 240 },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: footerData.line3,
            font: fontName,
            size: 16 // 8pt
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 10, after: 10, line: 240 },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: footerData.line4,
            font: fontName,
            size: 16 // 8pt
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 10, after: 10, line: 240 },
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: footerData.line5,
            font: fontName,
            size: 16 // 8pt
          })
        ]
      })
    ]
  });

  const doc = new Document({
    creator: 'Electricity Distribution Lanka (Private) Limited',
    title: `BEC Appointment Letter - ${data.tenderNumber || 'Tender'}`,
    description: 'Appointment of Bid Evaluation Committee',
    styles: {
      default: {
        document: {
          run: {
            font: fontName,
            size: normalSize
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: layout.pageSize.widthTwips,
              height: layout.pageSize.heightTwips,
              orientation: PageOrientation.PORTRAIT
            },
            margin: {
              top: layout.margins.topTwips,
              bottom: layout.margins.bottomTwips,
              left: layout.margins.leftTwips,
              right: layout.margins.rightTwips,
              header: layout.margins.headerTwips,
              footer: layout.margins.footerTwips
            }
          }
        },
        footers: {
          default: sectionFooter
        },
        children: paragraphs
      }
    ]
  });

  return await Packer.toBuffer(doc);
}

module.exports = {
  generateBecLetterDocx
};
