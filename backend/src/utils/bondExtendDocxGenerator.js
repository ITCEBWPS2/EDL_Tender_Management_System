const {
  Document,
  Paragraph,
  TextRun,
  AlignmentType,
  PageOrientation,
  Footer,
  Header,
  ImageRun,
  BorderStyle,
  TabStopType
} = require('docx');
const path = require('path');
const fs = require('fs');
const layout = require('../config/bondExtendConfig');
const {
  formatLetterDateLong,
  formatCurrencyAmount,
  resolvePlaceholders
} = require('./bondExtendPdfGenerator');

const LOGO_PATH = path.join(__dirname, '../../../frontend/src/assets/edl-logo.png');

/**
 * Builds a single section containing one letter with exact Word paragraphs and tabs
 */
function buildSingleLetterSection(letter, meta) {
  const bondType = meta.bondType || 'bid';
  const bondConfig = layout.bondTypes[bondType] || layout.bondTypes.bid;

  const fontName = layout.typography.fontFamily;
  const normalSize = 24; // 12pt in half-points
  const refSize = 20;    // 10pt in half-points

  const tenderNo = meta.tenderNumber || letter.myRef || '';
  const bondNo = letter.bondNumber || letter.bidBondNumber || '—';
  const amountFormatted = formatCurrencyAmount(letter.amount);
  const dateFormatted = formatLetterDateLong(letter.letterDate || new Date());

  const paragraphs = [];

  // Active body template (custom override vs shared template)
  const custom = letter.custom_body;
  const isCustom = custom && custom.enabled;
  const bodyConfig = isCustom ? custom : (meta.bodyTemplate || bondConfig.defaultBodyTemplate);

  // 1. Reference line: Your ref: ... My ref: ... Date: ...
  paragraphs.push(
    new Paragraph({
      tabStops: [
        { type: TabStopType.LEFT, position: 3600 },
        { type: TabStopType.RIGHT, position: 9000 }
      ],
      spacing: { before: 0, after: 180, line: 240 },
      children: [
        new TextRun({
          text: `Your ref: ${letter.yourRef || ''}`,
          font: fontName,
          size: refSize
        }),
        new TextRun({
          text: `\tMy ref: ${tenderNo}`,
          font: fontName,
          size: refSize
        }),
        new TextRun({
          text: `\tDate: ${dateFormatted}`,
          font: fontName,
          size: refSize
        })
      ]
    })
  );

  // Blank spacing
  paragraphs.push(new Paragraph({ spacing: { before: 60, after: 60 } }));

  // 2. Addressee block (left aligned)
  const bidderName = letter.bidderName || (bondType === 'performance' ? 'Contractor Name' : 'Bidder Name');
  paragraphs.push(
    new Paragraph({
      spacing: { before: 0, after: 40, line: 240 },
      children: [
        new TextRun({
          text: bidderName,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  const addressLines = (letter.bidderAddress || '').split('\n').map(l => l.trim()).filter(Boolean);
  addressLines.forEach(al => {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 0, after: 40, line: 240 },
        children: [
          new TextRun({
            text: al,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  });

  // 3. Salutation
  paragraphs.push(
    new Paragraph({
      spacing: { before: 80, after: 80, line: 240 },
      children: [
        new TextRun({
          text: bodyConfig.salutation || 'Dear Sir / Madam,',
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 4. Subject Heading Lines in Bold (Optional toggle)
  if (bodyConfig.showHeadingLines !== false) {
    const line1 = bondConfig.headingLine1Template(tenderNo);
    const line2 = bondConfig.headingLine2Template(bondNo, amountFormatted);
    paragraphs.push(
      new Paragraph({
        spacing: { before: 60, after: 40, line: 240 },
        children: [
          new TextRun({
            text: line1,
            bold: true,
            font: fontName,
            size: normalSize
          })
        ]
      }),
      new Paragraph({
        spacing: { before: 0, after: 120, line: 240 },
        children: [
          new TextRun({
            text: line2,
            bold: true,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  }

  // 5. Body Paragraphs (Editable & Justified)
  const templateParagraphs = Array.isArray(bodyConfig.paragraphs) && bodyConfig.paragraphs.length > 0
    ? bodyConfig.paragraphs
    : bondConfig.defaultBodyTemplate.paragraphs;

  templateParagraphs.forEach((p) => {
    const rawText = typeof p === 'string' ? p : p.text;
    const resolvedText = resolvePlaceholders(rawText, letter, meta, bondConfig);
    if (!resolvedText.trim()) return;

    const isBold = typeof p === 'object' && p.bold;
    const isUnderline = typeof p === 'object' && p.underline;

    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 60, after: 120, line: 276 },
        children: [
          new TextRun({
            text: resolvedText,
            bold: isBold,
            underline: isUnderline ? {} : undefined,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  });

  // 6. Sign-off
  paragraphs.push(
    new Paragraph({
      spacing: { before: 60, after: 40, line: 240 },
      children: [
        new TextRun({
          text: bodyConfig.closing || 'Thanking You.',
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 0, after: 40, line: 240 },
      children: [
        new TextRun({
          text: bodyConfig.valediction || 'Yours faithfully',
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      spacing: { before: 0, after: 540, line: 240 }, // ~3 blank lines for signature
      children: [
        new TextRun({
          text: 'Electricity Distribution Lanka (Private) Limited',
          bold: true,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // Signatory Name & Titles (keepLines + keepNext)
  const sigName = meta.signatoryName || layout.defaultSignatory.name;
  const sigTitle = meta.signatoryTitle || layout.defaultSignatory.title;
  const sigDivision = meta.signatoryDivision || layout.defaultSignatory.division;

  paragraphs.push(
    new Paragraph({
      keepLines: true,
      keepNext: true,
      spacing: { before: 0, after: 30, line: 240 },
      children: [
        new TextRun({
          text: sigName,
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      keepLines: true,
      keepNext: true,
      spacing: { before: 0, after: 30, line: 240 },
      children: [
        new TextRun({
          text: sigTitle,
          bold: true,
          font: fontName,
          size: normalSize
        })
      ]
    }),
    new Paragraph({
      keepLines: true,
      keepNext: true,
      spacing: { before: 0, after: 160, line: 240 },
      children: [
        new TextRun({
          text: sigDivision,
          bold: true,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  // 7. Copy to Bank Block (two-column via tab stops)
  const copyTabs = [
    { type: TabStopType.LEFT, position: 900 },
    { type: TabStopType.RIGHT, position: 9000 }
  ];

  const managerTitle = letter.copyToManagerTitle || (bondType === 'performance' ? ': The Manager' : 'The Manager');

  paragraphs.push(
    new Paragraph({
      tabStops: copyTabs,
      spacing: { before: 60, after: 30, line: 240 },
      children: [
        new TextRun({
          text: bondType === 'performance' ? 'Copy' : 'Copy:',
          bold: true,
          font: fontName,
          size: normalSize
        }),
        new TextRun({
          text: `\t${managerTitle}`,
          font: fontName,
          size: normalSize
        }),
        new TextRun({
          text: `\t${bondConfig.copyNoteLine1}`,
          font: fontName,
          size: normalSize
        })
      ]
    })
  );

  if (letter.bankName) {
    paragraphs.push(
      new Paragraph({
        tabStops: copyTabs,
        spacing: { before: 0, after: 30, line: 240 },
        children: [
          new TextRun({
            text: `\t${letter.bankName}`,
            font: fontName,
            size: normalSize
          }),
          new TextRun({
            text: `\t${bondConfig.copyNoteLine2Format(bondNo)}`,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  } else {
    paragraphs.push(
      new Paragraph({
        tabStops: copyTabs,
        spacing: { before: 0, after: 30, line: 240 },
        children: [
          new TextRun({
            text: `\t`,
            font: fontName,
            size: normalSize
          }),
          new TextRun({
            text: `\t${bondConfig.copyNoteLine2Format(bondNo)}`,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  }

  if (letter.bankBranch) {
    paragraphs.push(
      new Paragraph({
        tabStops: copyTabs,
        spacing: { before: 0, after: 30, line: 240 },
        children: [
          new TextRun({
            text: `\t${letter.bankBranch}`,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  }

  const bankAddrLines = (letter.bankAddress || '').split('\n').map(l => l.trim()).filter(Boolean);
  bankAddrLines.forEach(bal => {
    paragraphs.push(
      new Paragraph({
        tabStops: copyTabs,
        spacing: { before: 0, after: 30, line: 240 },
        children: [
          new TextRun({
            text: `\t${bal}`,
            font: fontName,
            size: normalSize
          })
        ]
      })
    );
  });

  // Header image (Configurable via layout.SHOW_LETTER_LOGO)
  let sectionHeader = undefined;
  if (layout.SHOW_LETTER_LOGO && fs.existsSync(LOGO_PATH)) {
    try {
      const logoBuffer = fs.readFileSync(LOGO_PATH);
      sectionHeader = new Header({
        children: [
          new Paragraph({
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                data: logoBuffer,
                transformation: {
                  width: 150,
                  height: 45
                }
              })
            ]
          })
        ]
      });
    } catch (e) {
      console.error('Error attaching logo to docx header:', e);
    }
  }

  // Footer block (Pinned to bottom of every page)
  const footerData = layout.companyFooter;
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
            size: 16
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
            size: 16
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
            size: 16
          })
        ]
      })
    ]
  });

  return {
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
          header: layout.SHOW_LETTER_LOGO ? layout.margins.headerTwips : 0,
          footer: layout.margins.footerTwips
        }
      }
    },
    headers: sectionHeader ? { default: sectionHeader } : undefined,
    footers: { default: sectionFooter },
    children: paragraphs
  };
}

/**
 * Generates DOCX buffer for one or multiple letters
 */
async function generateBondExtendDocx(lettersData, metaData) {
  const letters = Array.isArray(lettersData) ? lettersData : [lettersData];
  const sections = letters.map(letter => buildSingleLetterSection(letter, metaData));

  const doc = new Document({
    creator: 'Electricity Distribution Lanka (Private) Limited',
    title: `${metaData.bondType === 'performance' ? 'Performance' : 'Bid'} Bond Extension Letter - ${metaData.tenderNumber || 'Tender'}`,
    description: 'Bond Extension Notification & Request',
    styles: {
      default: {
        document: {
          run: {
            font: layout.typography.fontFamily,
            size: 24
          }
        }
      }
    },
    sections
  });

  const { Packer } = require('docx');
  return await Packer.toBuffer(doc);
}

module.exports = {
  generateBondExtendDocx,
  buildSingleLetterSection
};
