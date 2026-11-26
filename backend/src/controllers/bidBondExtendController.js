const mongoose = require('mongoose');
const Record = require('../models/Record');
const BidBondExtendLetter = require('../models/BidBondExtendLetter');
const layout = require('../config/bidBondExtendConfig');
const { generateBidBondExtendPdf } = require('../utils/bidBondExtendPdfGenerator');
const { generateBidBondExtendDocx } = require('../utils/bidBondExtendDocxGenerator');
const AuditLog = require('../utils/auditLogger');

/**
 * Calculates a default date offset by N months (safely avoiding timezone issues)
 */
function addMonths(date, months) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * GET /api/tenders/bid-bond-extend/list
 * Returns tenders that have bid bond requirements or submitted bid bonds.
 */
exports.listBidBondTenders = async (req, res, next) => {
  try {
    const { search = '', page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 20);

    const query = {
      $or: [
        { bid_bond_required: true },
        { 'bid_bonds.0': { $exists: true } },
        { bid_bond_number: { $exists: true, $ne: '' } }
      ]
    };

    if (search && String(search).trim()) {
      const q = String(search).trim();
      query.$and = [
        {
          $or: [
            { tender_number: new RegExp(q, 'i') },
            { description: new RegExp(q, 'i') },
            { category: new RegExp(q, 'i') }
          ]
        }
      ];
    }

    const total = await Record.countDocuments(query);
    const records = await Record.find(query)
      .select('tender_number description category status bid_bond_required bid_bond_number bid_bond_bank bid_bond_branch bid_validity_period bid_bond_expiry_date bid_bonds opening_sheet_data created_at')
      .sort({ created_at: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean();

    // Map summary fields
    const items = records.map(r => {
      const bonds = Array.isArray(r.bid_bonds) && r.bid_bonds.length > 0
        ? r.bid_bonds
        : r.bid_bond_number
        ? [{
            bidBondNumber: r.bid_bond_number,
            issuer: r.bid_bond_bank,
            expiryDate: r.bid_validity_period || r.bid_bond_expiry_date
          }]
        : [];

      // Find earliest expiry date
      let nearestExpiry = null;
      bonds.forEach(b => {
        const exp = b.expiryDate || r.bid_validity_period || r.bid_bond_expiry_date;
        if (exp) {
          const d = new Date(exp);
          if (!isNaN(d.getTime())) {
            if (!nearestExpiry || d < nearestExpiry) {
              nearestExpiry = d;
            }
          }
        }
      });

      return {
        _id: r._id,
        tenderNumber: r.tender_number,
        description: r.description || '',
        category: r.category || '',
        status: r.status || 'Active',
        bidBondCount: bonds.length,
        nearestExpiry: nearestExpiry ? nearestExpiry.toISOString() : null,
        hasBidBondData: bonds.length > 0
      };
    });

    res.json({
      items,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum)
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/tenders/:id/bid-bond-extend-letter
 * Loads stored letter data or initializes from Tender / Clerk 1 data.
 */
exports.getBidBondExtendLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tender = await Record.findById(id).populate('awarded_supplier').lean();
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const existingDoc = await BidBondExtendLetter.findOne({ tender_id: tender._id }).lean();
    if (existingDoc && Array.isArray(existingDoc.letters) && existingDoc.letters.length > 0) {
      return res.json({
        tenderId: tender._id,
        tenderNumber: tender.tender_number,
        signatoryName: existingDoc.signatory_name || layout.defaultSignatory.name,
        signatoryTitle: existingDoc.signatory_title || layout.defaultSignatory.title,
        signatoryDivision: existingDoc.signatory_division || layout.defaultSignatory.division,
        bodyTemplate: existingDoc.body_template || layout.defaultBodyTemplate,
        letters: existingDoc.letters
      });
    }

    // Otherwise, generate initial letters from tender data
    const tenderNo = tender.tender_number || '';
    const openingBidders = Array.isArray(tender.opening_sheet_data?.bidders)
      ? tender.opening_sheet_data.bidders
      : Array.isArray(tender.bidders)
      ? tender.bidders
      : [];

    const bidBonds = Array.isArray(tender.bid_bonds) ? tender.bid_bonds : [];

    const letters = [];

    // If per-bidder bid bonds exist:
    if (bidBonds.length > 0) {
      bidBonds.forEach(bb => {
        const matchingBidder = openingBidders.find(b => b.bidderId === bb.bidderId);
        const bidderName = bb.bidderName || matchingBidder?.name || '';
        const bidderAddress = bb.bidderAddress || matchingBidder?.address || '';
        const expDate = bb.expiryDate ? new Date(bb.expiryDate) : (tender.bid_validity_period ? new Date(tender.bid_validity_period) : null);
        const extendDate = expDate ? addMonths(expDate, layout.defaultExtensionMonths) : null;

        letters.push({
          bidderId: bb.bidderId || '',
          bidderName,
          bidderAddress,
          bidBondNumber: bb.reference || bb.bidBondNumber || tender.bid_bond_number || '',
          amount: bb.amount !== null && bb.amount !== undefined ? Number(bb.amount) : (tender.bid_bond_amount || 0),
          bankName: bb.issuer || tender.bid_bond_bank || '',
          bankBranch: tender.bid_bond_branch || '',
          bankAddress: '',
          expiryDate: expDate,
          extendUpToDate: extendDate,
          yourRef: '',
          myRef: tenderNo,
          letterDate: new Date(),
          copyToManagerTitle: 'The Manager'
        });
      });
    } else if (openingBidders.length > 0) {
      // Create a letter row per opening bidder
      openingBidders.forEach(ob => {
        const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : (tender.bid_bond_expiry_date ? new Date(tender.bid_bond_expiry_date) : null);
        const extendDate = expDate ? addMonths(expDate, layout.defaultExtensionMonths) : null;

        letters.push({
          bidderId: ob.bidderId || '',
          bidderName: ob.name || '',
          bidderAddress: ob.address || '',
          bidBondNumber: tender.bid_bond_number || '',
          amount: tender.bid_bond_amount || 0,
          bankName: tender.bid_bond_bank || '',
          bankBranch: tender.bid_bond_branch || '',
          bankAddress: '',
          expiryDate: expDate,
          extendUpToDate: extendDate,
          yourRef: '',
          myRef: tenderNo,
          letterDate: new Date(),
          copyToManagerTitle: 'The Manager'
        });
      });
    } else if (tender.bid_bond_number) {
      // Single bidder from Section 1
      const supplierName = tender.awarded_supplier?.name || tender.awarded_to || '';
      const supplierAddress = tender.awarded_supplier?.address || '';
      const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : null;
      const extendDate = expDate ? addMonths(expDate, layout.defaultExtensionMonths) : null;

      letters.push({
        bidderId: '',
        bidderName: supplierName,
        bidderAddress: supplierAddress,
        bidBondNumber: tender.bid_bond_number,
        amount: tender.bid_bond_amount || 0,
        bankName: tender.bid_bond_bank || '',
        bankBranch: tender.bid_bond_branch || '',
        bankAddress: '',
        expiryDate: expDate,
        extendUpToDate: extendDate,
        yourRef: '',
        myRef: tenderNo,
        letterDate: new Date(),
        copyToManagerTitle: 'The Manager'
      });
    }

    res.json({
      tenderId: tender._id,
      tenderNumber: tenderNo,
      signatoryName: layout.defaultSignatory.name,
      signatoryTitle: layout.defaultSignatory.title,
      signatoryDivision: layout.defaultSignatory.division,
      bodyTemplate: layout.defaultBodyTemplate,
      letters
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/tenders/:id/bid-bond-extend-letter
 * Saves or updates custom letter data for this tender.
 */
exports.saveBidBondExtendLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tender = await Record.findById(id);
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const {
      signatoryName = layout.defaultSignatory.name,
      signatoryTitle = layout.defaultSignatory.title,
      signatoryDivision = layout.defaultSignatory.division,
      bodyTemplate = layout.defaultBodyTemplate,
      letters = []
    } = req.body;

    const updated = await BidBondExtendLetter.findOneAndUpdate(
      { tender_id: tender._id },
      {
        $set: {
          tender_id: tender._id,
          tender_number: tender.tender_number,
          signatory_name: signatoryName,
          signatory_title: signatoryTitle,
          signatory_division: signatoryDivision,
          body_template: bodyTemplate,
          letters: letters.map(l => ({
            bidderId: l.bidderId || '',
            bidderName: l.bidderName || '',
            bidderAddress: l.bidderAddress || '',
            bidBondNumber: l.bidBondNumber || '',
            amount: l.amount ? Number(l.amount) : 0,
            bankName: l.bankName || '',
            bankBranch: l.bankBranch || '',
            bankAddress: l.bankAddress || '',
            expiryDate: l.expiryDate ? new Date(l.expiryDate) : null,
            extendUpToDate: l.extendUpToDate ? new Date(l.extendUpToDate) : null,
            yourRef: l.yourRef || '',
            myRef: l.myRef || tender.tender_number,
            letterDate: l.letterDate ? new Date(l.letterDate) : new Date(),
            copyToManagerTitle: l.copyToManagerTitle || 'The Manager',
            custom_body: l.custom_body || { enabled: false }
          })),
          updated_by: req.user?._id || null
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await AuditLog.create({
      user: req.user?.email,
      type: 'save',
      message: `Saved Bid Bond Extend Letter for tender ${tender.tender_number}`
    }, req).catch(() => {});

    res.json({
      message: 'Bid Bond Extend Letter saved successfully',
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/tenders/:id/bid-bond-extend-letter/download?format=pdf|docx&letterIndex=N
 */
exports.downloadBidBondExtendLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { format = 'pdf', letterIndex } = req.query;

    const tender = await Record.findById(id).lean();
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    let docRecord = await BidBondExtendLetter.findOne({ tender_id: tender._id }).lean();
    let letters = docRecord?.letters || [];

    if (!letters || letters.length === 0) {
      // Fallback: build default on the fly
      const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : null;
      letters = [{
        bidderName: tender.awarded_to || 'Bidder Name',
        bidderAddress: '',
        bidBondNumber: tender.bid_bond_number || '',
        amount: tender.bid_bond_amount || 0,
        bankName: tender.bid_bond_bank || '',
        bankBranch: tender.bid_bond_branch || '',
        bankAddress: '',
        expiryDate: expDate,
        extendUpToDate: expDate ? addMonths(expDate, layout.defaultExtensionMonths) : null,
        myRef: tender.tender_number,
        letterDate: new Date(),
        copyToManagerTitle: 'The Manager'
      }];
    }

    // Filter single letter if requested
    if (letterIndex !== undefined && letterIndex !== '') {
      const idx = parseInt(letterIndex, 10);
      if (!isNaN(idx) && letters[idx]) {
        letters = [letters[idx]];
      }
    }

    const metaData = {
      tenderNumber: tender.tender_number || '',
      signatoryName: docRecord?.signatory_name || layout.defaultSignatory.name,
      signatoryTitle: docRecord?.signatory_title || layout.defaultSignatory.title,
      signatoryDivision: docRecord?.signatory_division || layout.defaultSignatory.division,
      bodyTemplate: docRecord?.body_template || layout.defaultBodyTemplate
    };

    const safeTenderNo = (tender.tender_number || 'Tender').replace(/[^a-zA-Z0-9_-]/g, '-');

    if (format === 'docx') {
      const docxBuffer = await generateBidBondExtendDocx(letters, metaData);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="Bid_Bond_Extend_${safeTenderNo}.docx"`);
      return res.send(docxBuffer);
    }

    // Default: PDF
    const pdfBuffer = await generateBidBondExtendPdf(letters, metaData);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Bid_Bond_Extend_${safeTenderNo}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};
