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
    leftMm: 22,
    rightMm: 22,

    // PDF points: 72pt / 25.4mm
    topPt: 56.69,    // 20mm * 72 / 25.4
    bottomPt: 56.69, // 20mm * 72 / 25.4
    leftPt: 62.36,   // 22mm * 72 / 25.4
    rightPt: 62.36,  // 22mm * 72 / 25.4

    // DOCX twips: 56.6929 twips/mm
    topTwips: 1134,    // 20mm
    bottomTwips: 1134, // 20mm
    leftTwips: 1247,   // 22mm
    rightTwips: 1247,  // 22mm
    headerTwips: 708,
    footerTwips: 708,

    // Printable width: 11906 - 1247 - 1247 = 9412 twips (166mm = 470.55 pt)
    printableWidthTwips: 9412,
    printableWidthPt: 470.55,
    printableHeightPt: 728.51
  },

  // Typography (Single Source of Truth: Times New Roman 11pt)
  typography: {
    fontFamily: 'Times New Roman',
    cssFontFamily: '"Times New Roman", Times, serif',
    pdfFontRegular: 'Times-Roman',
    pdfFontBold: 'Times-Bold',
    fontSizePt: 11,
    fontSizeHalfPt: 22, // DOCX size in half-points: 11pt = 22
    lineSpacing: 1.15,
    docxLineSpacing: 276, // 1.15 * 240 = 276
    paragraphSpacingAfterPt: 12,
    docxParagraphSpacingAfterTwips: 240 // 12pt = 240 twips
  },

  // Unified Spacing Config (Single Source of Truth)
  spacing: {
    paragraphAfterPt: 12,
    signatureBeforePt: 36,
    footerRefBeforePt: 12,
    copyToBeforePt: 12,
    memberLineAfterPt: 0,
    spaceAfterMapPt: {
      none: 0,
      small: 6,
      normal: 12,
      large: 18
    }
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

  // Contact Footer Information (Pinned to bottom of page)
  contactFooter: {
    tel: '(+94 11) 2880600',
    fax: '(+94 11) 2880694',
    email: 'director.wps2@edl.lk',
    borderColor: '#7A1F2B'
  }
};

module.exports = BEC_LETTER_LAYOUT;
