/**
 * Central layout, dimensions and template constants for Bid Bond Extend Letter
 * Unified across PDF (points), Word DOCX (twips / half-points), and Web/Print CSS.
 *
 * Based on sample document Bid_Bond_Extend_2026_024.docx:
 * - Page: A4 (11907 x 16839 twips / 595.35 x 841.95 pt)
 * - Margins: Top 1152 twips (~20.3mm / 57.6pt), Bottom 1152 twips, Left 1440 twips (~25.4mm / 72pt), Right 1440 twips
 * - Header distance: 144 twips
 * - Footer distance: 144 twips
 * - Font: Times New Roman
 *   - Reference line ("Your ref: ..."): 10pt (20 half-pts)
 *   - Main body: 12pt (24 half-pts)
 *   - Signatory: 12pt (24 half-pts)
 *   - Footer text: 8-9pt (16-18 half-pts)
 */

const BID_BOND_EXTEND_LAYOUT = {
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
    contentWidthPt: 451.28, // 595.28 - 144
    contentWidthTwips: 9027 // 11907 - 2880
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

  // Default extension duration in months
  defaultExtensionMonths: 2,

  // Logo Configuration: Set to false to remove EDL logo from Bid Bond Extend letters
  SHOW_LETTER_LOGO: false,

  // Default Letter Body Template with Placeholders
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
};

module.exports = BID_BOND_EXTEND_LAYOUT;
