/**
 * Central layout, dimensions and template constants for Bond Extend Letters (Bid & Performance)
 * Unified across PDF (points), Word DOCX (twips / half-points), and Web/Print CSS.
 */

const BOND_TYPES_CONFIG = {
  bid: {
    type: 'bid',
    title: 'Bid Bond Extend Letter',
    pluralTitle: 'Bid Bond Extend Letters',
    bondLabel: 'Bid Bond',
    shortLabel: 'Bid Bond',
    filePrefix: 'Bid_Bond_Extend',
    defaultExtensionMonths: 2,
    amountPrefix: 'Rs. ',
    copyNoteLine1: '– For extending the bid bond',
    copyNoteLine2Format: (bondNo) => `${bondNo || '—'} & n.a. pl.`,
    headingLine1Template: (tenderNo) => `Tender No . ${tenderNo}`,
    headingLine2Template: (bondNo, amountFormatted) => `Bid Bond No: ${bondNo || '—'} for Rs. ${amountFormatted}`,
    defaultBodyTemplate: {
      salutation: 'Dear Sir / Madam,',
      showHeadingLines: true,
      paragraphs: [
        {
          id: 'p1',
          text: 'Hereby we notify that the above mentioned Bid Bond regarding the Tender No: {{tender_no}} which had been handed over to the Chief Executive Officer, Electricity Distribution Lanka (Private) Limited at above address, will expire on {{expiry_date}}',
          bold: false,
          underline: false
        },
        {
          id: 'p2',
          text: 'You are kindly requested to extend the above bid bond up to {{extend_date}} or a later date and submit at your earliest.',
          bold: false,
          underline: false
        }
      ],
      closing: 'Thanking You.',
      valediction: 'Yours faithfully'
    }
  },

  performance: {
    type: 'performance',
    title: 'Performance Bond Extend Letter',
    pluralTitle: 'Performance Bond Extend Letters',
    bondLabel: 'Performance Bond',
    shortLabel: 'Performance Bond',
    filePrefix: 'Performance_Bond_Extend',
    defaultExtensionMonths: 1, // sample: 15.10.2026 -> 15.11.2026
    amountPrefix: 'Rs ', // Note: sample has "Rs " without period
    copyNoteLine1: '– For extending the Performance Bond',
    copyNoteLine2Format: (bondNo) => `No. ${bondNo || '—'} & n.a. pl.`,
    headingLine1Template: (tenderNo) => `Extension of Performance Bond - Tender No . ${tenderNo}`,
    headingLine2Template: (bondNo, amountFormatted) => `Performance Bond No: ${bondNo || '—'}  for Rs ${amountFormatted}`,
    defaultBodyTemplate: {
      salutation: 'Dear Sir / Madam,',
      showHeadingLines: true,
      paragraphs: [
        {
          id: 'p1',
          text: 'Hereby we notify that the above mentioned Performance Bond regarding the Tender No: {{tender_no}} which had been handed over to the Chief Executive Officer, Electricity Distribution Lanka (Private) Limited at above address, will expire on {{expiry_date}}.',
          bold: false,
          underline: false
        },
        {
          id: 'p2',
          text: 'You are kindly requested to extend the above Performance Bond up to {{extend_date}} or a later date and submit at your earliest.',
          bold: false,
          underline: false
        }
      ],
      closing: 'Thanking You.',
      valediction: 'Yours faithfully'
    }
  }
};

const BOND_EXTEND_LAYOUT = {
  pageSize: {
    name: 'A4',
    widthMm: 210,
    heightMm: 297,
    widthPt: 595.28,
    heightPt: 841.89,
    widthTwips: 11907,
    heightTwips: 16839
  },

  margins: {
    topPt: 57.6,      // 1152 twips
    bottomPt: 57.6,   // 1152 twips
    leftPt: 72.0,     // 1440 twips (1 inch)
    rightPt: 72.0,    // 1440 twips (1 inch)
    topTwips: 1152,
    bottomTwips: 1152,
    leftTwips: 1440,
    rightTwips: 1440,
    headerTwips: 144,
    footerTwips: 144,
    contentWidthPt: 451.28,
    contentWidthTwips: 9027
  },

  typography: {
    fontFamily: 'Times New Roman',
    pdfFontRegular: 'Times-Roman',
    pdfFontBold: 'Times-Bold',
    pdfFontItalic: 'Times-Italic',
    fontSizeBodyPt: 12,
    fontSizeRefPt: 10,
    fontSizeFooterPt: 8.5
  },

  // Default Signatory
  defaultSignatory: {
    name: 'Eng. H.P.C.S. Manchanayake',
    title: 'Chief Engineer (Commercial)',
    division: 'Western Province South II'
  },

  // Company Footer Information (Pinned to bottom of every page)
  companyFooter: {
    line1: 'Office of the Director (Western Province South II)',
    line2: 'Electricity Distribution Lanka (Private) Limited',
    line3: '01st Floor, No.644, Sri Jayawardhanapura Mawatha, Ethulkotte, Sri Lanka',
    line4: 'Tele: +94 11 288 0600 / Fax: +94 11 288 0694  |  Website: www.edl.lk',
    line5: 'Company registration number: PV00338637'
  },

  // Logo Configuration: Set to false to omit EDL logo
  SHOW_LETTER_LOGO: false,

  // Types Map
  bondTypes: BOND_TYPES_CONFIG
};

module.exports = BOND_EXTEND_LAYOUT;
