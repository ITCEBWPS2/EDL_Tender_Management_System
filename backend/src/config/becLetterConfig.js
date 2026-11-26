/**
 * Central layout and dimension constants for BEC Appointment Letter
 * Unified across PDF (points), Word DOCX (twips / half-points), and Web/Print CSS (mm/pt).
 */

const BEC_LETTER_LAYOUT = {
  // Page size: A4 portrait (210mm x 297mm)
  pageSize: {
    name: 'A4',
    widthMm: 210,
    heightMm: 297,
    // PDFKit points: 210mm = 595.28 pt, 297mm = 841.89 pt
    widthPt: 595.28,
    heightPt: 841.89,
    // DOCX twips: 1mm = 56.6929 twips -> 210mm = 11906, 297mm = 16838
    widthTwips: 11906,
    heightTwips: 16838
  },

  // Margins: Top 20mm, Bottom 20mm, Left 25mm, Right 22mm
  // Printable area: (210 - 25 - 22) = 163mm wide x (297 - 20 - 20) = 257mm high
  margins: {
    topMm: 20,
    bottomMm: 20,
    leftMm: 25,
    rightMm: 22,

    // PDF points: 72pt / 25.4mm
    topPt: 56.69,    // 20mm * 72 / 25.4
    bottomPt: 56.69, // 20mm * 72 / 25.4
    leftPt: 70.87,   // 25mm * 72 / 25.4
    rightPt: 62.36,  // 22mm * 72 / 25.4

    // DOCX twips: 20 twips/pt or 56.6929 twips/mm
    topTwips: 1134,    // 20mm = 1134 twips
    bottomTwips: 1134, // 20mm = 1134 twips
    leftTwips: 1417,   // 25mm = 1417 twips
    rightTwips: 1247,  // 22mm = 1247 twips
    headerTwips: 708,
    footerTwips: 708,

    // Printable width: 11906 - 1417 - 1247 = 9242 twips (163mm = 462.05 pt)
    printableWidthTwips: 9242,
    printableWidthPt: 462.05,
    printableHeightPt: 728.51
  },

  // Typography
  typography: {
    fontFamily: 'Times New Roman',
    pdfFontRegular: 'Times-Roman',
    pdfFontBold: 'Times-Bold',
    fontSizePt: 12,
    fontSizeHalfPt: 24, // DOCX size in half-points: 12pt = 24
    lineSpacing: 1.35,  // Line height ~1.35
    docxLineSpacing: 276, // 1.15 * 240 = 276 in 240ths of a point
    paragraphSpacingAfterPt: 7, // ~7pt paragraph spacing
    docxParagraphSpacingAfterTwips: 120 // ~120 twips
  },

  // Office & Signatory defaults
  officeAddress: [
    'Office of the Director (WPSII),',
    'Electricity Distribution Lanka (Private) Limited,',
    'No:644, Sri Jayawardenapura Mw.,',
    'Ethulkotte.'
  ],
  defaultReferenceNo: 'Director(WPSII)/CE(COM)/BEC/02',
  defaultClosingTime: '10.00 a.m.',
  defaultSignatoryName: 'Eng. K.A.K. Jayathilake',
  defaultSignatoryTitle: 'Actg. Chief Engineer (Commercial & Admin)',
  defaultSignatoryOffice: 'Distribution Division 02',
  defaultFooterRef: 'Clk1/CE(Com)',

  // Company Footer Information (Pinned to bottom of page)
  companyFooter: {
    line1: 'Office of the Director (Western Province South II)',
    line2: 'Electricity Distribution Lanka (Private) Limited',
    line3: '01st Floor, No.644, Sri Jayawardhanapura Mawatha, Ethulkotte, Sri Lanka',
    line4: 'Tele: +94 11 288 0600 / Fax: +94 11 288 0694  |  Website: www.edl.lk',
    line5: 'Company registration number: PV00338637'
  }
};

module.exports = BEC_LETTER_LAYOUT;
