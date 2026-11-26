const mongoose = require('mongoose');
const Record = require('../models/Record');
const BondExtendLetter = require('../models/BondExtendLetter');
const BidBondExtendLetter = require('../models/BidBondExtendLetter'); // backward compat
const layout = require('../config/bondExtendConfig');
const { generateBondExtendPdf } = require('../utils/bondExtendPdfGenerator');
const { generateBondExtendDocx } = require('../utils/bondExtendDocxGenerator');
const AuditLog = require('../utils/auditLogger');

function addMonths(date, months) {
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * Lists tenders with bond data (supports bondType: 'bid' | 'performance')
 */
exports.listBondTenders = (bondType = 'bid') => async (req, res, next) => {
  try {
    const { search = '', page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 20);

    const query = bondType === 'performance'
      ? {
          $or: [
            { performance_bond_number: { $exists: true, $ne: '' } },
            { performance_bond_expiry: { $exists: true, $ne: null } }
          ]
        }
      : {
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
      .populate('awarded_supplier')
      .select('tender_number description category status bid_bond_required bid_bond_number bid_bond_bank bid_bond_branch bid_validity_period bid_bond_expiry_date bid_bonds opening_sheet_data performance_bond_number performance_bond_bank performance_bond_branch performance_bond_expiry awarded_to awarded_supplier created_at')
      .sort({ created_at: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean();

    const items = records.map(r => {
      if (bondType === 'performance') {
        const contractorName = r.awarded_supplier?.name || r.awarded_to || '';
        return {
          _id: r._id,
          tenderNumber: r.tender_number,
          description: r.description || '',
          category: r.category || '',
          status: r.status || 'Active',
          bondNumber: r.performance_bond_number || '',
          bankName: r.performance_bond_bank || '',
          bankBranch: r.performance_bond_branch || '',
          contractorName,
          expiryDate: r.performance_bond_expiry || null,
          hasLetter: false
        };
      }

      // Bid Bond listing logic
      const bonds = Array.isArray(r.bid_bonds) && r.bid_bonds.length > 0
        ? r.bid_bonds
        : r.bid_bond_number
        ? [{
            bidBondNumber: r.bid_bond_number,
            issuer: r.bid_bond_bank,
            expiryDate: r.bid_validity_period || r.bid_bond_expiry_date
          }]
        : [];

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
        nearestExpiryDate: nearestExpiry,
        bidders: bonds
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
 * Loads letter data for a tender (supports bondType: 'bid' | 'performance')
 */
exports.getBondExtendLetter = (bondType = 'bid') => async (req, res, next) => {
  try {
    const { id } = req.params;
    const tender = await Record.findById(id).populate('awarded_supplier').lean();
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const bondConfig = layout.bondTypes[bondType] || layout.bondTypes.bid;

    // Check BondExtendLetter first, fallback to BidBondExtendLetter if bondType === 'bid'
    let existingDoc = await BondExtendLetter.findOne({ tender_id: tender._id, bond_type: bondType }).lean();
    if (!existingDoc && bondType === 'bid') {
      existingDoc = await BidBondExtendLetter.findOne({ tender_id: tender._id }).lean();
    }

    if (existingDoc && Array.isArray(existingDoc.letters) && existingDoc.letters.length > 0) {
      return res.json({
        tenderId: tender._id,
        bondType,
        tenderNumber: tender.tender_number,
        signatoryName: existingDoc.signatory_name || layout.defaultSignatory.name,
        signatoryTitle: existingDoc.signatory_title || layout.defaultSignatory.title,
        signatoryDivision: existingDoc.signatory_division || layout.defaultSignatory.division,
        bodyTemplate: existingDoc.body_template || bondConfig.defaultBodyTemplate,
        letters: existingDoc.letters.map(l => ({
          ...l,
          bondNumber: l.bondNumber || l.bidBondNumber || ''
        }))
      });
    }

    // Generate initial letters from tender
    const tenderNo = tender.tender_number || '';
    const letters = [];

    if (bondType === 'performance') {
      const contractorName = tender.awarded_supplier?.name || tender.awarded_to || '';
      const contractorAddress = tender.awarded_supplier?.address || '';
      const expDate = tender.performance_bond_expiry ? new Date(tender.performance_bond_expiry) : null;
      const extendDate = expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null;

      letters.push({
        bidderId: '',
        bidderName: contractorName,
        bidderAddress: contractorAddress,
        bondNumber: tender.performance_bond_number || '',
        bidBondNumber: tender.performance_bond_number || '',
        amount: 0,
        bankName: tender.performance_bond_bank || '',
        bankBranch: tender.performance_bond_branch || '',
        bankAddress: '',
        expiryDate: expDate,
        extendUpToDate: extendDate,
        yourRef: '',
        myRef: tenderNo,
        letterDate: new Date(),
        copyToManagerTitle: ': The Manager'
      });
    } else {
      // Bid Bond letter initial generation
      const openingBidders = Array.isArray(tender.opening_sheet_data?.bidders)
        ? tender.opening_sheet_data.bidders
        : Array.isArray(tender.bidders)
        ? tender.bidders
        : [];
      const bidBonds = Array.isArray(tender.bid_bonds) ? tender.bid_bonds : [];

      if (bidBonds.length > 0) {
        bidBonds.forEach(bb => {
          const matchingBidder = openingBidders.find(b => b.bidderId === bb.bidderId);
          const bidderName = bb.bidderName || matchingBidder?.name || '';
          const bidderAddress = bb.bidderAddress || matchingBidder?.address || '';
          const expDate = bb.expiryDate ? new Date(bb.expiryDate) : (tender.bid_validity_period ? new Date(tender.bid_validity_period) : null);
          const extendDate = expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null;

          letters.push({
            bidderId: bb.bidderId || '',
            bidderName,
            bidderAddress,
            bondNumber: bb.reference || bb.bidBondNumber || tender.bid_bond_number || '',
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
        openingBidders.forEach(ob => {
          const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : (tender.bid_bond_expiry_date ? new Date(tender.bid_bond_expiry_date) : null);
          const extendDate = expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null;

          letters.push({
            bidderId: ob.bidderId || '',
            bidderName: ob.name || '',
            bidderAddress: ob.address || '',
            bondNumber: tender.bid_bond_number || '',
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
        const supplierName = tender.awarded_supplier?.name || tender.awarded_to || '';
        const supplierAddress = tender.awarded_supplier?.address || '';
        const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : null;
        const extendDate = expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null;

        letters.push({
          bidderId: '',
          bidderName: supplierName,
          bidderAddress: supplierAddress,
          bondNumber: tender.bid_bond_number,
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
    }

    res.json({
      tenderId: tender._id,
      bondType,
      tenderNumber: tenderNo,
      signatoryName: layout.defaultSignatory.name,
      signatoryTitle: layout.defaultSignatory.title,
      signatoryDivision: layout.defaultSignatory.division,
      bodyTemplate: bondConfig.defaultBodyTemplate,
      letters
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Saves or updates bond extend letters (supports bondType: 'bid' | 'performance')
 */
exports.saveBondExtendLetter = (bondType = 'bid') => async (req, res, next) => {
  try {
    const { id } = req.params;
    const tender = await Record.findById(id);
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const bondConfig = layout.bondTypes[bondType] || layout.bondTypes.bid;

    const {
      signatoryName = layout.defaultSignatory.name,
      signatoryTitle = layout.defaultSignatory.title,
      signatoryDivision = layout.defaultSignatory.division,
      bodyTemplate = bondConfig.defaultBodyTemplate,
      letters = []
    } = req.body;

    const formattedLetters = letters.map(l => ({
      bidderId: l.bidderId || '',
      bidderName: l.bidderName || '',
      bidderAddress: l.bidderAddress || '',
      bondNumber: l.bondNumber || l.bidBondNumber || '',
      bidBondNumber: l.bondNumber || l.bidBondNumber || '',
      amount: l.amount ? Number(l.amount) : 0,
      bankName: l.bankName || '',
      bankBranch: l.bankBranch || '',
      bankAddress: l.bankAddress || '',
      expiryDate: l.expiryDate ? new Date(l.expiryDate) : null,
      extendUpToDate: l.extendUpToDate ? new Date(l.extendUpToDate) : null,
      yourRef: l.yourRef || '',
      myRef: l.myRef || tender.tender_number,
      letterDate: l.letterDate ? new Date(l.letterDate) : new Date(),
      copyToManagerTitle: l.copyToManagerTitle || (bondType === 'performance' ? ': The Manager' : 'The Manager'),
      custom_body: l.custom_body || { enabled: false }
    }));

    // Update in BondExtendLetter
    const updated = await BondExtendLetter.findOneAndUpdate(
      { tender_id: tender._id, bond_type: bondType },
      {
        $set: {
          tender_id: tender._id,
          bond_type: bondType,
          tender_number: tender.tender_number,
          signatory_name: signatoryName,
          signatory_title: signatoryTitle,
          signatory_division: signatoryDivision,
          body_template: bodyTemplate,
          letters: formattedLetters,
          updated_by: req.user?._id || null
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Keep BidBondExtendLetter synchronized if bondType === 'bid' for backward compatibility
    if (bondType === 'bid') {
      await BidBondExtendLetter.findOneAndUpdate(
        { tender_id: tender._id },
        {
          $set: {
            tender_id: tender._id,
            tender_number: tender.tender_number,
            signatory_name: signatoryName,
            signatory_title: signatoryTitle,
            signatory_division: signatoryDivision,
            body_template: bodyTemplate,
            letters: formattedLetters,
            updated_by: req.user?._id || null
          }
        },
        { upsert: true }
      ).catch(() => {});
    }

    await AuditLog.create({
      user: req.user?.email,
      type: 'save',
      message: `Saved ${bondConfig.title} for tender ${tender.tender_number}`
    }, req).catch(() => {});

    res.json({
      message: `${bondConfig.title} saved successfully`,
      data: updated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Downloads bond extend letter (PDF / DOCX)
 */
exports.downloadBondExtendLetter = (bondType = 'bid') => async (req, res, next) => {
  try {
    const { id } = req.params;
    const { format = 'pdf', letterIndex } = req.query;

    const tender = await Record.findById(id).populate('awarded_supplier').lean();
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const bondConfig = layout.bondTypes[bondType] || layout.bondTypes.bid;

    let docRecord = await BondExtendLetter.findOne({ tender_id: tender._id, bond_type: bondType }).lean();
    if (!docRecord && bondType === 'bid') {
      docRecord = await BidBondExtendLetter.findOne({ tender_id: tender._id }).lean();
    }

    let letters = docRecord?.letters || [];

    if (!letters || letters.length === 0) {
      if (bondType === 'performance') {
        const expDate = tender.performance_bond_expiry ? new Date(tender.performance_bond_expiry) : null;
        letters = [{
          bidderName: tender.awarded_supplier?.name || tender.awarded_to || 'Contractor Name',
          bidderAddress: tender.awarded_supplier?.address || '',
          bondNumber: tender.performance_bond_number || '',
          bidBondNumber: tender.performance_bond_number || '',
          amount: 0,
          bankName: tender.performance_bond_bank || '',
          bankBranch: tender.performance_bond_branch || '',
          bankAddress: '',
          expiryDate: expDate,
          extendUpToDate: expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null,
          myRef: tender.tender_number,
          letterDate: new Date(),
          copyToManagerTitle: ': The Manager'
        }];
      } else {
        const expDate = tender.bid_validity_period ? new Date(tender.bid_validity_period) : null;
        letters = [{
          bidderName: tender.awarded_to || 'Bidder Name',
          bidderAddress: '',
          bondNumber: tender.bid_bond_number || '',
          bidBondNumber: tender.bid_bond_number || '',
          amount: tender.bid_bond_amount || 0,
          bankName: tender.bid_bond_bank || '',
          bankBranch: tender.bid_bond_branch || '',
          bankAddress: '',
          expiryDate: expDate,
          extendUpToDate: expDate ? addMonths(expDate, bondConfig.defaultExtensionMonths) : null,
          myRef: tender.tender_number,
          letterDate: new Date(),
          copyToManagerTitle: 'The Manager'
        }];
      }
    }

    if (letterIndex !== undefined && letterIndex !== '') {
      const idx = parseInt(letterIndex, 10);
      if (!isNaN(idx) && letters[idx]) {
        letters = [letters[idx]];
      }
    }

    const metaData = {
      bondType,
      tenderNumber: tender.tender_number || '',
      signatoryName: docRecord?.signatory_name || layout.defaultSignatory.name,
      signatoryTitle: docRecord?.signatory_title || layout.defaultSignatory.title,
      signatoryDivision: docRecord?.signatory_division || layout.defaultSignatory.division,
      bodyTemplate: docRecord?.body_template || bondConfig.defaultBodyTemplate
    };

    const safeTenderNo = (tender.tender_number || 'Tender').replace(/[^a-zA-Z0-9_-]/g, '-');
    const filenameBase = `${bondConfig.filePrefix}_${safeTenderNo}`;

    if (format === 'docx') {
      const docxBuffer = await generateBondExtendDocx(letters, metaData);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.docx"`);
      return res.send(docxBuffer);
    }

    const pdfBuffer = await generateBondExtendPdf(letters, metaData);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filenameBase}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};
