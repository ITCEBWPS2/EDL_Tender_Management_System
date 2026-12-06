const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  UnderlineType,
  BorderStyle,
  PageOrientation,
  Footer,
  TabStopType
} = require('docx');
const layout = require('../config/becLetterConfig');
const { formatBecMember } = require('./becMemberFormatter');
const { formatClosingTimeForVariant } = require('./becBidParagraph');
const { formatLongDate, formatDotDate, getWeekday } = require('./becLetterPdfGenerator');

/**
 * Clean text replacement helper matching PDF generator rules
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
 * Generates BEC Appointment Letter DOCX
 * Exact A4 portrait (11906 x 16838 twips) with margins:
 * Top 1134 twips (20mm), Bottom 1134 twips (20mm), Left 1417 twips (25mm), Right 1247 twips (22mm).
 * Font: Times New Roman 12pt (24 half-pts), line spacing 276 (1.15), paragraph spacing after 120 twips.
 */
async function generateBecLetterDocx(data) {
  const fontName = layout.typography.fontFamily;
  const normalSize = layout.typography.fontSizeHalfPt || 22; // 11pt = 22 half-points
  const lineSpacing = layout.typography.docxLineSpacing || 276; // 1.15 line height
  const pSpacingAfter = (layout.spacing?.paragraphAfterPt ?? 12) * 20; // 12pt = 240 twips
  const spaceMapPt = layout.spacing?.spaceAfterMapPt || { none: 0, small: 6, normal: 12, large: 18 };
  const sigBeforeTwips = (layout.spacing?.signatureBeforePt ?? 36) * 20; // 36pt = 720 twips
  const refBeforeTwips = (layout.spacing?.footerRefBeforePt ?? 12) * 20; // 12pt = 240 twips
  const copyBeforeTwips = (layout.spacing?.copyToBeforePt ?? 12) * 20; // 12pt = 240 twips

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

  // 4. Chairman block ("Name - Designation (Unit)")
  const chairmanFormatted = formatBecMember({
    name: data.chairmanName,
    designation: data.chairmanDesignation,
    unit: data.chairmanUnit
  });
  if (chairmanFormatted) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 40, after: pSpacingAfter, line: lineSpacing },
        children: [
          new TextRun({
            text: chairmanFormatted,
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
    subjectLine2.split(/\r?\n/).forEach((line) => {
      subjectRuns.push(new TextRun({ break: 1, text: line, bold: true, font: fontName, size: normalSize }));
    });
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
      const blockAfterTwips = (p.spaceAfter && spaceMapPt[p.spaceAfter] !== undefined
        ? spaceMapPt[p.spaceAfter]
        : (layout.spacing?.paragraphAfterPt ?? 12)) * 20;
      if (p.type === 'membersBlock') {
        if (data.showMembersBlock !== false && members.length > 0) {
          members.forEach((m, mIdx) => {
            paragraphs.push(
              new Paragraph({
                spacing: {
                  before: 0,
                  after: mIdx === members.length - 1 ? blockAfterTwips : 0,
                  line: 240
                },
                indent: { left: 720 },
                keepLines: true,
                children: [
                  new TextRun({
                    text: m.formatted,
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
              spacing: { before: 0, after: blockAfterTwips, line: lineSpacing },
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
        paragraphs.push(
          new Paragraph({
            spacing: { before: 20, after: mIdx === members.length - 1 ? pSpacingAfter : 30, line: lineSpacing },
            indent: { left: 720 },
            keepLines: true,
            children: [
              new TextRun({
                text: m.formatted,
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

  // 7. Signatory Block (36pt space above for signature, tight lines)
  paragraphs.push(
    new Paragraph({
      spacing: { before: sigBeforeTwips, after: 0, line: 240 },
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
      spacing: { before: 0, after: 0, line: 240 },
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
      spacing: { before: 0, after: 0, line: 240 },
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

  // 8. Footer Reference (12pt gap above)
  paragraphs.push(
    new Paragraph({
      spacing: { before: refBeforeTwips, after: 0, line: 240 },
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

  // 9. Copy To Block (12pt gap above, tight lines)
  if (data.copyToText && data.copyToText.trim()) {
    const copyLines = data.copyToText.trim().split('\n').filter(Boolean);
    copyLines.forEach((cLine, idx) => {
      paragraphs.push(
        new Paragraph({
          spacing: { before: idx === 0 ? copyBeforeTwips : 0, after: 0, line: 240 },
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
    paragraphs.push(
      new Paragraph({
        spacing: { before: copyBeforeTwips, after: 0, line: 240 },
        indent: { left: 1080, hanging: 1080 },
        keepLines: true,
        children: [
          new TextRun({
            text: 'Copy to :\t',
            font: fontName,
            size: normalSize
          }),
          new TextRun({
            text: firstM.formatted,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );

    for (let i = 1; i < members.length; i++) {
      const m = members[i];
      paragraphs.push(
        new Paragraph({
          spacing: { before: 0, after: 0, line: 240 },
          indent: { left: 1080 },
          keepLines: true,
          children: [
            new TextRun({
              text: m.formatted,
              font: fontName,
              size: normalSize
            })
          ]
        })
      );
    }
  }

  // 10. BEC Letter Contact Footer defined as real docx section Footer
  const footerCfg = layout.contactFooter || {
    tel: '(+94 11) 2880600',
    fax: '(+94 11) 2880694',
    email: 'director.wps2@edl.lk',
    borderColor: '#7A1F2B'
  };
  const borderHex = String(footerCfg.borderColor || '#7A1F2B').replace(/^#/, '');
  const printableTwips = layout.margins.printableWidthTwips || 9242;

  const sectionFooter = new Footer({
    children: [
      new Paragraph({
        spacing: { before: 40, after: 40, line: 240 },
        border: {
          top: {
            color: borderHex,
            space: 4,
            style: BorderStyle.SINGLE,
            size: 6
          },
          bottom: {
            color: borderHex,
            space: 4,
            style: BorderStyle.SINGLE,
            size: 6
          }
        },
        tabStops: [
          { type: TabStopType.CENTER, position: Math.round(printableTwips / 2) },
          { type: TabStopType.RIGHT, position: printableTwips }
        ],
        children: [
          new TextRun({
            text: `Tel: ${footerCfg.tel}\tFax: ${footerCfg.fax}\te-Mail: ${footerCfg.email}`,
            font: fontName,
            size: normalSize, // 11pt in half-points
            color: '000000'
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
