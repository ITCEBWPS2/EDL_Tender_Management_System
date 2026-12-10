const mongoose = require('mongoose');
const Record = require('../models/Record');
const Counter = require('../models/Counter');
const PoleRecord = require('../models/PoleRecord');
const MaterialRecord = require('../models/MaterialRecord');
const ServiceRecord = require('../models/ServiceRecord');
const AuditLog = require('../models/AuditLog');
const { normalizeRole } = require('../config/roles');
const Joi = require('joi');

const formatDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const date = new Date(value);
  if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  return value;
};

// --- SEARCH TENDERS ---
exports.searchTenders = async (req, res, next) => {
  try {
    const { by = 'tenderNumber', q = '', stage } = req.query;
    const queryStr = String(q).trim();
    if (!queryStr) {
      return res.json([]);
    }

    const filter = {};
    const regex = new RegExp(queryStr.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'), 'i');

    if (by === 'plCode' || by === 'pl_code') {
      filter.pl_code = regex;
    } else {
      filter.tender_number = regex;
    }

    // Optional explicit stage filter stays available; defaults to all tenders
    if (stage && String(stage).trim()) {
      filter.workflow_stage = String(stage).trim();
    }

    // Exclude unsubmitted drafts from tender search (so Clerk 2, Clerk 3 never see them)
    // unless includeDrafts is explicitly passed (e.g. for Clerk 1 / Admin management)
    if (req.query.includeDrafts !== 'true') {
      filter.is_draft = { $ne: true };
    }

    const records = await Record.find(filter)
      .populate('awarded_supplier')
      .limit(20)
      .sort({ created_at: -1 });

    const formatted = records.map(r => ({
      id: r._id.toString(),
      _id: r._id.toString(),
      tenderNumber: r.tender_number || '',
      plCode: r.pl_code || '',
      relevantTo: r.relevant_to || '',
      category: r.category || '',
      description: r.description || '',
      bidStartDate: formatDate(r.bid_start_date),
      bidClosingDate: formatDate(r.bid_closing_date),
      bidOpenDate: formatDate(r.bid_open_date),
      fileSentToTecDate: formatDate(r.file_sent_to_tec_date),
      approvedDate: formatDate(r.approved_date),
      ppcItemNumber: r.ppc_item_number || '',
      ppcDate: formatDate(r.ppc_date),
      awardedTo: r.awarded_to || '',
      awardedSupplier: r.awarded_supplier ? {
        id: r.awarded_supplier._id.toString(),
        name: r.awarded_supplier.name,
        address: r.awarded_supplier.address,
        contact: r.awarded_supplier.contact,
        email: r.awarded_supplier.email,
        registrationNo: r.awarded_supplier.registrationNo
      } : null,
      serviceAgreementStartDate: formatDate(r.service_agreement_start_date),
      serviceAgreementEndDate: formatDate(r.service_agreement_end_date),
      bidderTenderType: r.bidder_tender_type || '',
      dateOfAward: formatDate(r.date_of_award),
      deliveryPeriod: r.delivery_period || '',
      bidBondNumber: r.bid_bond_number || '',
      bidBondBank: r.bid_bond_bank || '',
      bidValidityDate: formatDate(r.bid_validity_period),
      bidValidityPeriod: formatDate(r.bid_validity_period),
      performanceBondNumber: r.performance_bond_number || '',
      performanceBondBank: r.performance_bond_bank || '',
      performanceBondBranch: r.performance_bond_branch || '',
      performanceBondExpiry: formatDate(r.performance_bond_expiry),
      performanceBondExpiryDate: formatDate(r.performance_bond_expiry),
      performanceBondRemark: r.performance_bond_remark || '',
      finalRemark: r.final_remark || '',
      remark: r.remark || '',
      clerk3Status: r.clerk3_status || '',
      clerk3Remark: r.clerk3_remark || '',
      clerk3FinalRemark: r.clerk3_final_remark || '',
      workflowStage: r.workflow_stage || 'clerk1_pending',
      status: r.status || 'Under Evaluation'
    }));

    res.json(formatted);
  } catch (err) {
    next(err);
  }
};

// --- GET TENDER BY ID ---
exports.getTenderById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const r = await Record.findById(req.params.id).populate('awarded_supplier');
    if (!r) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    res.json({
      id: r._id.toString(),
      _id: r._id.toString(),
      tenderNumber: r.tender_number || '',
      plCode: r.pl_code || '',
      relevantTo: r.relevant_to || '',
      category: r.category || '',
      description: r.description || '',
      bidStartDate: formatDate(r.bid_start_date),
      paperNoticeDate: formatDate(r.paper_notice_date || r.bid_start_date),
      bidClosingDate: formatDate(r.bid_closing_date),
      bidOpenDate: formatDate(r.bid_open_date),
      fileSentToTecDate: formatDate(r.file_sent_to_tec_date),
      approvedDate: formatDate(r.approved_date),
      tecCommitteeNumber: r.tec_committee_number || '',
      tecChairman: r.tec_chairman || '',
      tecMember1: r.tec_member1 || '',
      tecMember2: r.tec_member2 || '',
      tecMember3: r.tec_member3 || '',
      ppcItemNumber: r.ppc_item_number || '',
      ppcDate: formatDate(r.ppc_date),
      awardedTo: r.awarded_to || '',
      awardedSupplier: r.awarded_supplier ? {
        id: r.awarded_supplier._id.toString(),
        name: r.awarded_supplier.name,
        address: r.awarded_supplier.address,
        contact: r.awarded_supplier.contact,
        email: r.awarded_supplier.email,
        registrationNo: r.awarded_supplier.registrationNo
      } : null,
      serviceAgreementStartDate: formatDate(r.service_agreement_start_date),
      serviceAgreementEndDate: formatDate(r.service_agreement_end_date),
      bidderTenderType: r.bidder_tender_type || '',
      dateOfAward: formatDate(r.date_of_award),
      deliveryPeriod: r.delivery_period || '',
      bidBondNumber: r.bid_bond_number || '',
      bidBondBank: r.bid_bond_bank || '',
      bidValidityDate: formatDate(r.bid_validity_period),
      bidValidityPeriod: formatDate(r.bid_validity_period),
      performanceBondNumber: r.performance_bond_number || '',
      performanceBondBank: r.performance_bond_bank || '',
      performanceBondBranch: r.performance_bond_branch || '',
      performanceBondExpiry: formatDate(r.performance_bond_expiry),
      performanceBondExpiryDate: formatDate(r.performance_bond_expiry),
      performanceBondRemark: r.performance_bond_remark || '',
      finalRemark: r.final_remark || '',
      remark: r.remark || '',
      clerk3Status: r.clerk3_status || '',
      clerk3Remark: r.clerk3_remark || '',
      clerk3FinalRemark: r.clerk3_final_remark || '',
      workflowStage: r.workflow_stage || 'clerk1_pending',
      workflowHistory: Array.isArray(r.workflow_history)
        ? r.workflow_history.map(h => ({
            stage: h.stage,
            action: h.action,
            by: h.by ? h.by.toString() : null,
            byName: h.by_name || '',
            byEmail: h.by_email || '',
            role: h.role || '',
            note: h.note || '',
            at: h.at
          }))
        : [],
      status: r.status || 'Under Evaluation'
    });
  } catch (err) {
    next(err);
  }
};

// --- UPDATE MANAGE + BIDDER DETAILS (Clerk 2 section 3 & 4) ---
const manageSchema = Joi.object({
  approvedDate: Joi.date().iso().allow('', null),
  ppcItemNumber: Joi.string().trim().allow(''),
  ppcDate: Joi.date().iso().allow('', null),
  awardedSupplierId: Joi.string().allow('', null),
  awardedTo: Joi.string().trim().allow(''),
  agreementStartDate: Joi.date().iso().allow('', null),
  agreementEndDate: Joi.date().iso().allow('', null),
  bidderTenderType: Joi.string().valid('service_civil', 'material', '').allow('', null),
  bidder_tender_type: Joi.string().valid('service_civil', 'material', '').allow('', null),
  dateOfAward: Joi.date().iso().allow('', null),
  date_of_award: Joi.date().iso().allow('', null),
  deliveryPeriod: Joi.string().trim().allow('', null),
  delivery_period: Joi.string().trim().allow('', null)
}).custom((value, helpers) => {
  if (value.agreementStartDate && value.agreementEndDate) {
    const start = new Date(value.agreementStartDate);
    const end = new Date(value.agreementEndDate);
    if (end < start) {
      return helpers.error('any.custom', { message: 'End Date of Service Agreement must be on or after Start Date' });
    }
  }
  return value;
});

exports.updateManage = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const tenderRecord = await Record.findById(req.params.id);
    if (!tenderRecord) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    // Stage enforcement for Clerk 2
    const userRole = normalizeRole(req.user?.role);
    const stage = tenderRecord.workflow_stage || 'clerk1_pending';
    const isBypass = userRole === 'admin' || userRole === 'super_admin';

    if (!isBypass) {
      if (userRole === 'clerk2') {
        if (stage === 'clerk1_pending') {
          return res.status(403).json({
            message: 'This record is not at your stage yet. Waiting for Clerk 1 to finish.'
          });
        } else if (stage !== 'clerk2_pending') {
          return res.status(403).json({
            message: 'You have already submitted this record. Outside your stage, this record is read-only.'
          });
        }
      } else {
        return res.status(403).json({
          message: 'This record is not at your stage yet.'
        });
      }
    }

    const { error, value } = manageSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, curr) => {
          acc[curr.path[0] || 'general'] = curr.message;
          return acc;
        }, {})
      });
    }

    const updates = {};
    if (value.approvedDate !== undefined) {
      updates.approved_date = value.approvedDate ? new Date(value.approvedDate) : null;
    }
    if (value.ppcItemNumber !== undefined) {
      updates.ppc_item_number = value.ppcItemNumber.trim();
    }
    if (value.ppcDate !== undefined) {
      updates.ppc_date = value.ppcDate ? new Date(value.ppcDate) : null;
    }
    if (value.awardedSupplierId !== undefined) {
      updates.awarded_supplier = value.awardedSupplierId && mongoose.Types.ObjectId.isValid(value.awardedSupplierId)
        ? value.awardedSupplierId
        : null;
    }
    if (value.awardedTo !== undefined) {
      updates.awarded_to = value.awardedTo.trim();
    }
    if (value.agreementStartDate !== undefined) {
      updates.service_agreement_start_date = value.agreementStartDate ? new Date(value.agreementStartDate) : null;
    }
    if (value.agreementEndDate !== undefined) {
      updates.service_agreement_end_date = value.agreementEndDate ? new Date(value.agreementEndDate) : null;
    }
    const chosenType = value.bidderTenderType !== undefined ? value.bidderTenderType : value.bidder_tender_type;
    if (chosenType !== undefined) {
      updates.bidder_tender_type = chosenType || '';
    }
    const awardDate = value.dateOfAward !== undefined ? value.dateOfAward : value.date_of_award;
    if (awardDate !== undefined) {
      updates.date_of_award = awardDate ? new Date(awardDate) : null;
    }
    const delivPeriod = value.deliveryPeriod !== undefined ? value.deliveryPeriod : value.delivery_period;
    if (delivPeriod !== undefined) {
      updates.delivery_period = delivPeriod ? delivPeriod.trim() : '';
    }

    const updated = await Record.findByIdAndUpdate(req.params.id, updates, { new: true }).populate('awarded_supplier');
    if (!updated) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    try {
      await AuditLog.create({
        user_id: req.user?._id || req.user?.id || null,
        user_email: req.user?.email || 'unknown',
        user_role: req.user?.role || 'unknown',
        action: 'update:record_part2',
        module: 'records',
        description: `Updated Part 2 (Award & Manage Details) for tender ${updated.tender_number}`,
        record_id: updated._id,
        ip_address: req.ip || req.connection?.remoteAddress || ''
      });
    } catch (auditErr) {
      console.error('AuditLog creation error for updateManageTender:', auditErr);
    }

    res.json({
      id: updated._id.toString(),
      _id: updated._id.toString(),
      tenderNumber: updated.tender_number,
      approvedDate: formatDate(updated.approved_date),
      ppcItemNumber: updated.ppc_item_number,
      ppcDate: formatDate(updated.ppc_date),
      awardedTo: updated.awarded_to,
      awardedSupplier: updated.awarded_supplier ? {
        id: updated.awarded_supplier._id.toString(),
        name: updated.awarded_supplier.name,
        address: updated.awarded_supplier.address,
        contact: updated.awarded_supplier.contact,
        email: updated.awarded_supplier.email,
        registrationNo: updated.awarded_supplier.registrationNo
      } : null,
      serviceAgreementStartDate: formatDate(updated.service_agreement_start_date),
      serviceAgreementEndDate: formatDate(updated.service_agreement_end_date),
      bidderTenderType: updated.bidder_tender_type || '',
      dateOfAward: formatDate(updated.date_of_award),
      deliveryPeriod: updated.delivery_period || ''
    });
  } catch (err) {
    next(err);
  }
};

// --- UPDATE CLERK 3 DETAILS (Performance Bond, Status, Remark, Final Remark) ---
const clerk3Schema = Joi.object({
  bidBondNumber: Joi.any(),
  bidBondType: Joi.any(),
  bidBondBank: Joi.any(),
  bidBondBranch: Joi.any(),
  bidValidityDate: Joi.any(),
  bidValidityPeriod: Joi.any(),
  performanceBondNumber: Joi.string().trim().max(100).allow('', null).messages({
    'string.max': 'Performance Bond Number must not exceed 100 characters'
  }),
  performanceBondType: Joi.string().valid('bank', 'piv', 'cheque', '').allow('', null),
  performanceBondBank: Joi.string().trim().max(150).allow('', null).messages({
    'string.max': 'Performance Bond Bank name must not exceed 150 characters'
  }),
  performanceBondBranch: Joi.string().trim().max(100).allow('', null).messages({
    'string.max': 'Performance Bond Branch must not exceed 100 characters'
  }),
  performanceBondExpiry: Joi.date().iso().allow('', null).optional(),
  performanceBondExpiryDate: Joi.date().iso().allow('', null).optional(),
  status: Joi.string().trim().max(100).allow('', null),
  remark: Joi.string().trim().max(1000).allow('', null),
  finalRemark: Joi.string().trim().max(2000).allow('', null)
});

exports.updateClerk3 = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const tenderRecord = await Record.findById(req.params.id);
    if (!tenderRecord) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    // Bid Bond fields are managed exclusively by Clerk 1
    if (
      req.body.bidBondNumber !== undefined ||
      req.body.bidBondBank !== undefined ||
      req.body.bidBondBranch !== undefined ||
      req.body.bidValidityDate !== undefined ||
      req.body.bidValidityPeriod !== undefined
    ) {
      return res.status(403).json({
        message: 'Bid Bond details are entered by Clerk 1 and cannot be modified by Clerk 3.'
      });
    }

    // Stage enforcement for Clerk 3
    const userRole = normalizeRole(req.user?.role);
    const stage = tenderRecord.workflow_stage || 'clerk1_pending';
    const isBypass = userRole === 'admin' || userRole === 'super_admin';

    if (!isBypass) {
      if (userRole === 'clerk3') {
        if (stage === 'clerk1_pending' || stage === 'clerk2_pending') {
          return res.status(403).json({
            message: 'This record is not at your stage yet.'
          });
        } else if (stage !== 'clerk3_pending') {
          return res.status(403).json({
            message: 'You have already submitted this record. Outside your stage, this record is read-only.'
          });
        }
      } else {
        return res.status(403).json({
          message: 'This record is not at your stage yet.'
        });
      }
    }

    const { error, value } = clerk3Schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, curr) => {
          acc[curr.path[0] || 'general'] = curr.message;
          return acc;
        }, {})
      });
    }

    const updates = {};

    if (value.performanceBondNumber !== undefined) {
      updates.performance_bond_number = value.performanceBondNumber ? value.performanceBondNumber.trim() : '';
    }
    if (value.performanceBondType !== undefined) {
      updates.performance_bond_type = value.performanceBondType ? value.performanceBondType.trim() : '';
      if (updates.performance_bond_type === 'piv' || !updates.performance_bond_type) {
        updates.performance_bond_bank = '';
        updates.performance_bond_branch = '';
      }
    }
    if (value.performanceBondBank !== undefined && updates.performance_bond_type !== 'piv') {
      updates.performance_bond_bank = value.performanceBondBank ? value.performanceBondBank.trim() : '';
    }
    if (value.performanceBondBranch !== undefined && updates.performance_bond_type !== 'piv') {
      updates.performance_bond_branch = value.performanceBondBranch ? value.performanceBondBranch.trim() : '';
    }
    if (value.performanceBondExpiry !== undefined || value.performanceBondExpiryDate !== undefined) {
      const expVal = value.performanceBondExpiryDate !== undefined ? value.performanceBondExpiryDate : value.performanceBondExpiry;
      updates.performance_bond_expiry = expVal ? new Date(expVal) : null;
    }

    if (value.status !== undefined) {
      const trimmedStatus = value.status ? value.status.trim() : '';
      if (trimmedStatus) {
        updates.status = trimmedStatus;
      }
      updates.clerk3_status = trimmedStatus;
    }

    if (value.remark !== undefined) {
      const trimmedRemark = value.remark ? value.remark.trim() : '';
      updates.clerk3_remark = trimmedRemark;
      // Also update remark if set
      if (trimmedRemark) {
        updates.remark = trimmedRemark;
      }
    }

    if (value.finalRemark !== undefined) {
      const trimmedFinal = value.finalRemark ? value.finalRemark.trim() : '';
      updates.final_remark = trimmedFinal;
      updates.performance_bond_remark = trimmedFinal;
      updates.clerk3_final_remark = trimmedFinal;
    }

    const updated = await Record.findByIdAndUpdate(req.params.id, updates, { new: true }).populate('awarded_supplier');
    if (!updated) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    try {
      await AuditLog.create({
        user_id: req.user?._id || req.user?.id || null,
        user_email: req.user?.email || 'unknown',
        user_role: req.user?.role || 'unknown',
        action: 'update:record_part3',
        module: 'bonds',
        description: `Updated Part 3 (Bonds & Remarks) for tender ${updated.tender_number}`,
        record_id: updated._id,
        ip_address: req.ip || req.connection?.remoteAddress || ''
      });
    } catch (auditErr) {
      console.error('AuditLog creation error for updateClerk3:', auditErr);
    }

    res.json({
      id: updated._id.toString(),
      _id: updated._id.toString(),
      tenderNumber: updated.tender_number,
      plCode: updated.pl_code,
      description: updated.description,
      bidBondNumber: updated.bid_bond_number || '',
      bidBondType: updated.bid_bond_type || '',
      bidBondBank: updated.bid_bond_bank || '',
      bidBondBranch: updated.bid_bond_branch || '',
      bidValidityDate: formatDate(updated.bid_validity_period),
      bidValidityPeriod: formatDate(updated.bid_validity_period),
      bidBondVerificationStatus: updated.bid_bond_verification_status || 'pending',
      bidBondVerifiedBy: updated.bid_bond_verified_by || '',
      bidBondVerifiedAt: formatDate(updated.bid_bond_verified_at),
      bidBondVerificationNote: updated.bid_bond_verification_note || '',
      performanceBondNumber: updated.performance_bond_number || '',
      performanceBondType: updated.performance_bond_type || '',
      performanceBondBank: updated.performance_bond_bank || '',
      performanceBondBranch: updated.performance_bond_branch || '',
      performanceBondExpiry: formatDate(updated.performance_bond_expiry),
      performanceBondExpiryDate: formatDate(updated.performance_bond_expiry),
      status: updated.status || 'Under Evaluation',
      remark: updated.remark || '',
      finalRemark: updated.final_remark || '',
      clerk3Status: updated.clerk3_status || updated.status || '',
      clerk3Remark: updated.clerk3_remark || updated.remark || '',
      clerk3FinalRemark: updated.clerk3_final_remark || updated.final_remark || ''
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tenders/:id/bid-bond/verify
 * Verification of Clerk 1's Bid Bond details by Clerk 3, Admin, or Super Admin
 * Body: { bidderId?: string, status: "verified" | "rejected", note?: string }
 */
exports.verifyBidBond = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const record = await Record.findById(id);
    if (!record) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const { bidderId, status, note } = req.body;
    if (!status || !['verified', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Valid status ("verified" or "rejected") is required.' });
    }

    if (status === 'rejected' && (!note || !note.trim())) {
      return res.status(400).json({ message: 'A rejection note is required explaining why the Bid Bond was rejected.' });
    }

    const verifiedBy = req.user?.name || req.user?.email || 'Clerk 3';
    const now = new Date();
    const cleanNote = (note || '').trim();

    // Check if we are verifying a specific bidder or the whole/legacy record
    if (bidderId && Array.isArray(record.bid_bonds) && record.bid_bonds.length > 0) {
      const idx = record.bid_bonds.findIndex(b => b.bidderId === bidderId);
      if (idx === -1) {
        return res.status(404).json({ message: `Bidder with ID ${bidderId} not found in bid bonds.` });
      }

      const item = record.bid_bonds[idx];
      item.verification = {
        status,
        verifiedBy,
        verifiedAt: now,
        remark: cleanNote
      };
      item.updatedAt = now;
      record.markModified('bid_bonds');

      // Update aggregate tender-level status
      const allVerified = record.bid_bonds.every(b => b.verification?.status === 'verified');
      const anyRejected = record.bid_bonds.some(b => b.verification?.status === 'rejected');

      record.bid_bond_verification_status = allVerified ? 'verified' : (anyRejected ? 'rejected' : 'pending');
      record.bid_bond_verified_by = verifiedBy;
      record.bid_bond_verified_at = now;
      record.bid_bond_verification_note = cleanNote;
    } else {
      // Legacy single bid bond verification or all-bidders batch
      if (!record.bid_bond_number || !record.bid_bond_number.trim()) {
        const hasAnyNumber = Array.isArray(record.bid_bonds) && record.bid_bonds.some(b => (b.bidBondNumber || '').trim());
        if (!hasAnyNumber) {
          return res.status(400).json({
            message: 'Cannot verify Bid Bond because no Bid Bond Number was entered by Clerk 1.'
          });
        }
      }

      record.bid_bond_verification_status = status;
      record.bid_bond_verified_by = verifiedBy;
      record.bid_bond_verified_at = now;
      record.bid_bond_verification_note = cleanNote;

      if (Array.isArray(record.bid_bonds)) {
        record.bid_bonds.forEach(item => {
          item.verification = {
            status,
            verifiedBy,
            verifiedAt: now,
            remark: cleanNote
          };
          item.updatedAt = now;
        });
        record.markModified('bid_bonds');
      }
    }

    await record.save();

    // Audit Log
    try {
      await AuditLog.create({
        user_id: req.user?._id || req.user?.id || null,
        user_email: req.user?.email || 'unknown',
        user_role: req.user?.role || 'unknown',
        action: `verify:bid_bond_${status}`,
        module: 'bonds',
        description: `Bid Bond marked as ${status} for tender ${record.tender_number} by ${verifiedBy}. Bidder: ${bidderId || 'all'}. Note: ${cleanNote || 'None'}`,
        record_id: record._id,
        ip_address: req.ip || req.connection?.remoteAddress || ''
      });
    } catch (auditErr) {
      console.error('AuditLog error:', auditErr);
    }

    // Notify Clerk 1
    try {
      const { sendNotification } = require('../utils/notificationHelper');
      sendNotification({
        role: 'clerk1',
        title: `Bid Bond ${status === 'verified' ? 'Verified' : 'Rejected'}`,
        message: `Bid Bond for ${record.tender_number} has been ${status} by ${verifiedBy}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
        tenderId: record._id.toString(),
        tenderNumber: record.tender_number
      }).catch(e => console.error('Notification error:', e));
    } catch (notifErr) {
      console.error('Notification send error:', notifErr);
    }

    return res.json({
      message: `Bid bond has been marked as ${status}.`,
      bidBonds: record.bid_bonds || [],
      bidBondVerificationStatus: record.bid_bond_verification_status,
      bidBondVerifiedBy: record.bid_bond_verified_by,
      bidBondVerifiedAt: record.bid_bond_verified_at,
      bidBondVerificationNote: record.bid_bond_verification_note
    });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// POLES CRUD
// =========================================================

const poleSchema = Joi.object({
  poleType: Joi.string().valid('RC', 'PS').default('RC'),
  poleLength: Joi.number().min(0).required().messages({
    'number.base': 'Pole length must be a valid number',
    'any.required': 'Pole length is required'
  }),
  poleWeight: Joi.number().min(0).required().messages({
    'number.base': 'Pole weight must be a valid number',
    'any.required': 'Pole weight is required'
  }),
  totalPoles: Joi.number().min(0).required().messages({
    'number.base': 'Total number of poles must be a valid number',
    'any.required': 'Total number of poles is required'
  }),
  unitPrice: Joi.number().min(0).required().messages({
    'number.base': 'Unit price must be a valid number',
    'any.required': 'Unit price is required'
  }),
  serialNumberAssign: Joi.string().trim().allow(''),
  batchNo: Joi.string().trim().allow(''),
  batchQuantity: Joi.number().min(0).allow(null, 0),
  deliveryDate: Joi.date().iso().allow('', null),
  readyLetterReceivedDate: Joi.date().iso().allow('', null),
  testingTeamAppointedDate: Joi.date().iso().allow('', null),
  teamMembers: Joi.string().trim().allow(''),
  testReportReceivedOn: Joi.date().iso().allow('', null),
  deliveredQuantity: Joi.number().min(0).allow(null, 0),
  grnSignedDate: Joi.date().iso().allow('', null),
  paymentProcessDate: Joi.date().iso().allow('', null),
  supplier: Joi.string().trim().allow('', null),
  supplierName: Joi.string().trim().allow(''),
  awardedDate: Joi.date().iso().allow('', null),
  performanceBondExpiry: Joi.date().iso().allow('', null),
  deliveryDueDate: Joi.date().iso().allow('', null),
  testedSerialNumbers: Joi.string().trim().allow(''),
  testPass: Joi.string().valid('Yes', 'No', '').allow(''),
  remarks: Joi.string().trim().allow('')
});

const formatPole = (p) => ({
  id: p._id.toString(),
  _id: p._id.toString(),
  tenderId: p.record_id.toString(),
  tenderNumber: p.tender_number,
  plCode: p.pl_code,
  poleType: p.pole_type,
  poleLength: p.pole_length,
  poleWeight: p.pole_weight,
  computedLabel: p.computed_label,
  totalPoles: p.total_poles,
  unitPrice: p.unit_price,
  totalPrice: p.total_price,
  serialNumberAssign: p.serial_number_assign || '',
  batchNo: p.batch_no || '',
  batchQuantity: p.batch_quantity || 0,
  deliveryDate: formatDate(p.delivery_date),
  readyLetterReceivedDate: formatDate(p.ready_letter_received_date),
  testingTeamAppointedDate: formatDate(p.testing_team_appointed_date),
  teamMembers: p.team_members || '',
  testReportReceivedOn: formatDate(p.test_report_received_on),
  deliveredQuantity: p.delivered_quantity || 0,
  grnSignedDate: formatDate(p.grn_signed_date),
  paymentProcessDate: formatDate(p.payment_process_date),
  supplier: p.supplier ? (p.supplier._id ? p.supplier._id.toString() : p.supplier.toString()) : null,
  supplierName: p.supplier_name || (p.supplier && p.supplier.name ? p.supplier.name : ''),
  awardedDate: formatDate(p.awarded_date),
  performanceBondExpiry: formatDate(p.performance_bond_expiry),
  deliveryDueDate: formatDate(p.delivery_due_date),
  testedSerialNumbers: p.tested_serial_numbers || '',
  testPass: p.test_pass || '',
  remarks: p.remarks || '',
  createdAt: p.created_at,
  updatedAt: p.updated_at
});

exports.listPoles = async (req, res, next) => {
  try {
    const poles = await PoleRecord.find({ record_id: req.params.id })
      .populate('supplier')
      .sort({ created_at: -1 });
    res.json(poles.map(formatPole));
  } catch (err) {
    next(err);
  }
};

exports.createPole = async (req, res, next) => {
  try {
    const tender = await Record.findById(req.params.id);
    if (!tender) return res.status(404).json({ message: 'Tender not found' });

    const { error, value } = poleSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    const totalPrice = Number(value.totalPoles) * Number(value.unitPrice);
    const computedLabel = `${value.poleLength}m/${value.poleWeight}kg ${value.poleType} Pole`;

    const pole = await PoleRecord.create({
      record_id: tender._id,
      tender_number: tender.tender_number,
      pl_code: tender.pl_code || '',
      pole_type: value.poleType,
      pole_length: value.poleLength,
      pole_weight: value.poleWeight,
      computed_label: computedLabel,
      total_poles: value.totalPoles,
      unit_price: value.unitPrice,
      total_price: totalPrice,
      serial_number_assign: value.serialNumberAssign || '',
      batch_no: value.batchNo || '',
      batch_quantity: value.batchQuantity || 0,
      delivery_date: value.deliveryDate ? new Date(value.deliveryDate) : null,
      ready_letter_received_date: value.readyLetterReceivedDate ? new Date(value.readyLetterReceivedDate) : null,
      testing_team_appointed_date: value.testingTeamAppointedDate ? new Date(value.testingTeamAppointedDate) : null,
      team_members: value.teamMembers || '',
      test_report_received_on: value.testReportReceivedOn ? new Date(value.testReportReceivedOn) : null,
      delivered_quantity: value.deliveredQuantity || 0,
      grn_signed_date: value.grnSignedDate ? new Date(value.grnSignedDate) : null,
      payment_process_date: value.paymentProcessDate ? new Date(value.paymentProcessDate) : null,
      supplier: value.supplier && mongoose.Types.ObjectId.isValid(value.supplier) ? value.supplier : null,
      supplier_name: value.supplierName || '',
      awarded_date: value.awardedDate ? new Date(value.awardedDate) : null,
      performance_bond_expiry: value.performanceBondExpiry ? new Date(value.performanceBondExpiry) : null,
      delivery_due_date: value.deliveryDueDate ? new Date(value.deliveryDueDate) : null,
      tested_serial_numbers: value.testedSerialNumbers || '',
      test_pass: value.testPass || '',
      remarks: value.remarks || ''
    });

    const populated = await PoleRecord.findById(pole._id).populate('supplier');
    res.status(201).json(formatPole(populated || pole));
  } catch (err) {
    next(err);
  }
};

exports.updatePole = async (req, res, next) => {
  try {
    const { poleId } = req.params;
    const { error, value } = poleSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    const totalPrice = Number(value.totalPoles) * Number(value.unitPrice);
    const computedLabel = `${value.poleLength}m/${value.poleWeight}kg ${value.poleType} Pole`;

    const updated = await PoleRecord.findOneAndUpdate(
      { _id: poleId, record_id: req.params.id },
      {
        pole_type: value.poleType,
        pole_length: value.poleLength,
        pole_weight: value.poleWeight,
        computed_label: computedLabel,
        total_poles: value.totalPoles,
        unit_price: value.unitPrice,
        total_price: totalPrice,
        serial_number_assign: value.serialNumberAssign || '',
        batch_no: value.batchNo || '',
        batch_quantity: value.batchQuantity || 0,
        delivery_date: value.deliveryDate ? new Date(value.deliveryDate) : null,
        ready_letter_received_date: value.readyLetterReceivedDate ? new Date(value.readyLetterReceivedDate) : null,
        testing_team_appointed_date: value.testingTeamAppointedDate ? new Date(value.testingTeamAppointedDate) : null,
        team_members: value.teamMembers || '',
        test_report_received_on: value.testReportReceivedOn ? new Date(value.testReportReceivedOn) : null,
        delivered_quantity: value.deliveredQuantity || 0,
        grn_signed_date: value.grnSignedDate ? new Date(value.grnSignedDate) : null,
        payment_process_date: value.paymentProcessDate ? new Date(value.paymentProcessDate) : null,
        supplier: value.supplier && mongoose.Types.ObjectId.isValid(value.supplier) ? value.supplier : null,
        supplier_name: value.supplierName !== undefined ? value.supplierName : '',
        awarded_date: value.awardedDate ? new Date(value.awardedDate) : null,
        performance_bond_expiry: value.performanceBondExpiry ? new Date(value.performanceBondExpiry) : null,
        delivery_due_date: value.deliveryDueDate ? new Date(value.deliveryDueDate) : null,
        tested_serial_numbers: value.testedSerialNumbers || '',
        test_pass: value.testPass !== undefined ? value.testPass : '',
        remarks: value.remarks !== undefined ? value.remarks : ''
      },
      { new: true }
    ).populate('supplier');

    if (!updated) return res.status(404).json({ message: 'Pole record not found' });
    res.json(formatPole(updated));
  } catch (err) {
    next(err);
  }
};

exports.deletePole = async (req, res, next) => {
  try {
    const deleted = await PoleRecord.findOneAndDelete({ _id: req.params.poleId, record_id: req.params.id });
    if (!deleted) return res.status(404).json({ message: 'Pole record not found' });
    res.json({ message: 'Pole record deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// MATERIALS CRUD
// =========================================================

// Accept Lxxxx, Exxxx, Wxxxx, or 'No PL' or any standard alphanumeric code
const itemCodeRegex = /^([a-zA-Z]\d+|No PL|NO PL|no pl|[a-zA-Z0-9\-\/ ]+)$/i;

const materialSchema = Joi.object({
  itemCode: Joi.string().trim().required().messages({
    'any.required': 'Item Code is required'
  }),
  materialName: Joi.string().trim().allow(''),
  description: Joi.string().trim().allow(''),
  quantity: Joi.number().min(0).required().messages({
    'number.base': 'Quantity must be a valid number',
    'any.required': 'Quantity is required'
  }),
  unit: Joi.string().trim().allow('', null).default('Nos'),
  unitPrice: Joi.number().min(0).allow('', null).default(0),
  totalPrice: Joi.number().min(0).allow('', null),
  awardedSupplier: Joi.string().trim().allow('', null),
  awardedTo: Joi.string().trim().allow('', null),
  awardDate: Joi.date().iso().allow('', null),
  awardGroupId: Joi.string().trim().allow('', null),
  awardTotalPrice: Joi.number().min(0).allow('', null),
  paymentDate: Joi.date().iso().allow('', null)
});

const formatMaterial = (m) => ({
  id: m._id.toString(),
  _id: m._id.toString(),
  tenderId: m.record_id ? (m.record_id._id ? m.record_id._id.toString() : m.record_id.toString()) : '',
  tenderNumber: m.tender_number,
  itemCode: m.item_code,
  materialName: m.description || '',
  description: m.description || '',
  quantity: m.quantity,
  unit: m.unit || 'Nos',
  unitPrice: m.unit_price,
  totalPrice: m.total_price,
  awardedSupplier: m.awarded_supplier ? (m.awarded_supplier._id ? m.awarded_supplier._id.toString() : m.awarded_supplier.toString()) : null,
  awardedSupplierName: m.awarded_supplier && m.awarded_supplier.name ? m.awarded_supplier.name : (m.awarded_to || ''),
  awardedTo: m.awarded_to || (m.awarded_supplier && m.awarded_supplier.name ? m.awarded_supplier.name : ''),
  awardDate: formatDate(m.award_date),
  awardGroupId: m.award_group_id || '',
  awardTotalPrice: m.award_total_price !== undefined && m.award_total_price !== null ? m.award_total_price : null,
  paymentDate: formatDate(m.payment_date),
  createdAt: m.created_at,
  updatedAt: m.updated_at
});

exports.listMaterials = async (req, res, next) => {
  try {
    const materials = await MaterialRecord.find({ record_id: req.params.id })
      .populate('awarded_supplier')
      .sort({ created_at: -1 });
    res.json(materials.map(formatMaterial));
  } catch (err) {
    next(err);
  }
};

exports.createMaterial = async (req, res, next) => {
  try {
    const tender = await Record.findById(req.params.id);
    if (!tender) return res.status(404).json({ message: 'Tender not found' });

    const { error, value } = materialSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    let formattedItemCode = value.itemCode.trim();
    if (formattedItemCode.toLowerCase() === 'no pl') {
      formattedItemCode = 'No PL';
    } else {
      formattedItemCode = formattedItemCode.toUpperCase();
    }

    const matDescription = value.materialName || value.description || '';
    const quantity = Number(value.quantity) || 0;
    const unitPrice = value.unitPrice !== undefined && value.unitPrice !== null && value.unitPrice !== '' ? Number(value.unitPrice) : 0;
    const totalPrice = value.totalPrice !== undefined && value.totalPrice !== null && value.totalPrice !== ''
      ? Number(value.totalPrice)
      : quantity * unitPrice;

    // Resolve supplier name if supplier ID provided
    let awardedSupplierId = value.awardedSupplier || null;
    let awardedToName = value.awardedTo || '';
    if (awardedSupplierId && mongoose.Types.ObjectId.isValid(awardedSupplierId)) {
      const supp = await Supplier.findById(awardedSupplierId).lean();
      if (supp) awardedToName = supp.name;
    } else {
      awardedSupplierId = null;
    }

    const material = await MaterialRecord.create({
      record_id: tender._id,
      tender_number: tender.tender_number,
      item_code: formattedItemCode,
      description: matDescription,
      quantity,
      unit: value.unit || 'Nos',
      unit_price: unitPrice,
      total_price: totalPrice,
      awarded_supplier: awardedSupplierId,
      awarded_to: awardedToName,
      award_date: value.awardDate ? new Date(value.awardDate) : null,
      award_group_id: value.awardGroupId ? String(value.awardGroupId).trim() : '',
      award_total_price: value.awardTotalPrice !== undefined && value.awardTotalPrice !== null && value.awardTotalPrice !== '' ? Number(value.awardTotalPrice) : null,
      payment_date: value.paymentDate ? new Date(value.paymentDate) : null
    });

    const populated = await MaterialRecord.findById(material._id).populate('awarded_supplier');
    res.status(201).json(formatMaterial(populated || material));
  } catch (err) {
    next(err);
  }
};

exports.updateMaterial = async (req, res, next) => {
  try {
    const { materialId } = req.params;
    const { error, value } = materialSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    let formattedItemCode = value.itemCode.trim();
    if (formattedItemCode.toLowerCase() === 'no pl') {
      formattedItemCode = 'No PL';
    } else {
      formattedItemCode = formattedItemCode.toUpperCase();
    }

    const matDescription = value.materialName || value.description || '';
    const quantity = Number(value.quantity) || 0;
    const unitPrice = value.unitPrice !== undefined && value.unitPrice !== null && value.unitPrice !== '' ? Number(value.unitPrice) : 0;
    const totalPrice = value.totalPrice !== undefined && value.totalPrice !== null && value.totalPrice !== ''
      ? Number(value.totalPrice)
      : quantity * unitPrice;

    let awardedSupplierId = value.awardedSupplier || null;
    let awardedToName = value.awardedTo || '';
    if (awardedSupplierId && mongoose.Types.ObjectId.isValid(awardedSupplierId)) {
      const supp = await Supplier.findById(awardedSupplierId).lean();
      if (supp) awardedToName = supp.name;
    } else {
      awardedSupplierId = null;
    }

    const updated = await MaterialRecord.findOneAndUpdate(
      { _id: materialId, record_id: req.params.id },
      {
        item_code: formattedItemCode,
        description: matDescription,
        quantity,
        unit: value.unit || 'Nos',
        unit_price: unitPrice,
        total_price: totalPrice,
        awarded_supplier: awardedSupplierId,
        awarded_to: awardedToName,
        award_date: value.awardDate ? new Date(value.awardDate) : null,
        award_group_id: value.awardGroupId ? String(value.awardGroupId).trim() : '',
        award_total_price: value.awardTotalPrice !== undefined && value.awardTotalPrice !== null && value.awardTotalPrice !== '' ? Number(value.awardTotalPrice) : null,
        payment_date: value.paymentDate ? new Date(value.paymentDate) : null
      },
      { new: true }
    ).populate('awarded_supplier');

    if (!updated) return res.status(404).json({ message: 'Material record not found' });
    res.json(formatMaterial(updated));
  } catch (err) {
    next(err);
  }
};

exports.deleteMaterial = async (req, res, next) => {
  try {
    const deleted = await MaterialRecord.findOneAndDelete({ _id: req.params.materialId, record_id: req.params.id });
    if (!deleted) return res.status(404).json({ message: 'Material record not found' });
    res.json({ message: 'Material record deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// SERVICE CRUD
// =========================================================

const serviceSchema = Joi.object({
  description: Joi.string().trim().allow(''),
  awardedPrice: Joi.number().min(0).allow(null, '').optional(),
  serviceType: Joi.string().valid('Janitorial', 'Security', 'Building', 'Vehicle', 'Retender', '').allow('', null).optional(),
  awardedDate: Joi.date().iso().allow('', null).optional(),
  awardedSupplierId: Joi.string().allow('', null).optional(),
  awardedSupplierName: Joi.string().trim().allow('', null).optional(),
  awardedPriceExVat: Joi.number().min(0).allow(null, '').optional(),
  contractStartDate: Joi.date().iso().allow('', null).optional(),
  contractEndDate: Joi.date().iso().allow('', null).optional(),
  performanceBondExpiry: Joi.date().iso().allow('', null).optional(),
  note: Joi.string().trim().allow('', null).optional()
});

const formatService = (s) => ({
  id: s._id.toString(),
  _id: s._id.toString(),
  tenderId: s.record_id ? s.record_id.toString() : '',
  tenderNumber: s.tender_number,
  description: s.description || '',
  awardedPrice: s.awarded_price !== undefined && s.awarded_price !== null ? s.awarded_price : (s.awarded_price_ex_vat || 0),
  serviceType: s.service_type || '',
  awardedDate: formatDate(s.awarded_date),
  awardedSupplierId: s.awarded_supplier ? (s.awarded_supplier._id ? s.awarded_supplier._id.toString() : s.awarded_supplier.toString()) : '',
  awardedSupplierName: s.awarded_supplier && s.awarded_supplier.name ? s.awarded_supplier.name : (s.awarded_supplier_name || ''),
  awardedPriceExVat: s.awarded_price_ex_vat !== undefined && s.awarded_price_ex_vat !== null ? s.awarded_price_ex_vat : (s.awarded_price || null),
  contractStartDate: formatDate(s.contract_start_date),
  contractEndDate: formatDate(s.contract_end_date),
  performanceBondExpiry: formatDate(s.performance_bond_expiry),
  note: s.note || '',
  createdAt: s.created_at,
  updatedAt: s.updated_at
});

exports.listServices = async (req, res, next) => {
  try {
    const services = await ServiceRecord.find({ record_id: req.params.id })
      .populate('awarded_supplier')
      .sort({ created_at: -1 });
    res.json(services.map(formatService));
  } catch (err) {
    next(err);
  }
};

exports.createService = async (req, res, next) => {
  try {
    const tender = await Record.findById(req.params.id);
    if (!tender) return res.status(404).json({ message: 'Tender not found' });

    const { error, value } = serviceSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    const priceVal = value.awardedPrice !== undefined && value.awardedPrice !== '' && value.awardedPrice !== null
      ? Number(value.awardedPrice)
      : (value.awardedPriceExVat !== undefined && value.awardedPriceExVat !== '' && value.awardedPriceExVat !== null ? Number(value.awardedPriceExVat) : 0);

    const priceExVat = value.awardedPriceExVat !== undefined && value.awardedPriceExVat !== '' && value.awardedPriceExVat !== null
      ? Number(value.awardedPriceExVat)
      : (priceVal || null);

    let supplierRef = null;
    let suppName = value.awardedSupplierName ? value.awardedSupplierName.trim() : '';
    if (value.awardedSupplierId && mongoose.Types.ObjectId.isValid(value.awardedSupplierId)) {
      supplierRef = value.awardedSupplierId;
      if (!suppName) {
        const foundSupp = await Supplier.findById(value.awardedSupplierId).lean();
        if (foundSupp) suppName = foundSupp.name;
      }
    }

    const service = await ServiceRecord.create({
      record_id: tender._id,
      tender_number: tender.tender_number,
      description: value.description || '',
      awarded_price: priceVal,
      service_type: value.serviceType || '',
      awarded_date: value.awardedDate ? new Date(value.awardedDate) : null,
      awarded_supplier: supplierRef,
      awarded_supplier_name: suppName,
      awarded_price_ex_vat: priceExVat,
      contract_start_date: value.contractStartDate ? new Date(value.contractStartDate) : null,
      contract_end_date: value.contractEndDate ? new Date(value.contractEndDate) : null,
      performance_bond_expiry: value.performanceBondExpiry ? new Date(value.performanceBondExpiry) : null,
      note: value.note || ''
    });

    const populated = await ServiceRecord.findById(service._id).populate('awarded_supplier');
    res.status(201).json(formatService(populated));
  } catch (err) {
    next(err);
  }
};

exports.updateService = async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const { error, value } = serviceSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: error.details.reduce((acc, c) => {
          acc[c.path[0]] = c.message;
          return acc;
        }, {})
      });
    }

    const priceVal = value.awardedPrice !== undefined && value.awardedPrice !== '' && value.awardedPrice !== null
      ? Number(value.awardedPrice)
      : (value.awardedPriceExVat !== undefined && value.awardedPriceExVat !== '' && value.awardedPriceExVat !== null ? Number(value.awardedPriceExVat) : 0);

    const priceExVat = value.awardedPriceExVat !== undefined && value.awardedPriceExVat !== '' && value.awardedPriceExVat !== null
      ? Number(value.awardedPriceExVat)
      : (priceVal || null);

    let supplierRef = null;
    let suppName = value.awardedSupplierName ? value.awardedSupplierName.trim() : '';
    if (value.awardedSupplierId && mongoose.Types.ObjectId.isValid(value.awardedSupplierId)) {
      supplierRef = value.awardedSupplierId;
      if (!suppName) {
        const foundSupp = await Supplier.findById(value.awardedSupplierId).lean();
        if (foundSupp) suppName = foundSupp.name;
      }
    }

    const updated = await ServiceRecord.findOneAndUpdate(
      { _id: serviceId, record_id: req.params.id },
      {
        description: value.description || '',
        awarded_price: priceVal,
        service_type: value.serviceType || '',
        awarded_date: value.awardedDate ? new Date(value.awardedDate) : null,
        awarded_supplier: supplierRef,
        awarded_supplier_name: suppName,
        awarded_price_ex_vat: priceExVat,
        contract_start_date: value.contractStartDate ? new Date(value.contractStartDate) : null,
        contract_end_date: value.contractEndDate ? new Date(value.contractEndDate) : null,
        performance_bond_expiry: value.performanceBondExpiry ? new Date(value.performanceBondExpiry) : null,
        note: value.note || ''
      },
      { new: true }
    ).populate('awarded_supplier');

    if (!updated) return res.status(404).json({ message: 'Service record not found' });
    res.json(formatService(updated));
  } catch (err) {
    next(err);
  }
};

exports.deleteService = async (req, res, next) => {
  try {
    const deleted = await ServiceRecord.findOneAndDelete({ _id: req.params.serviceId, record_id: req.params.id });
    if (!deleted) return res.status(404).json({ message: 'Service record not found' });
    res.json({ message: 'Service record deleted successfully' });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// NEXT NUMBER (preview / suggestion for next sequence)
// =========================================================

exports.getNextNumber = async (req, res, next) => {
  try {
    const { type, year } = req.query;

    // Validate type
    if (!type || !['T', 'Q'].includes(String(type).toUpperCase())) {
      return res.status(400).json({ message: 'type must be T or Q' });
    }
    // Validate year
    const yearNum = parseInt(year, 10);
    if (!year || !/^\d{4}$/.test(String(year)) || yearNum < 2000 || yearNum > 2100) {
      return res.status(400).json({ message: 'year must be a 4-digit number between 2000 and 2100' });
    }

    const normalType = String(type).toUpperCase();
    const normalYear = String(year);

    // Scan tenders collection for highest existing sequence
    // (parse the last part of tenderNumber as an integer, e.g. "0005" -> 5)
    const pattern = new RegExp(`^WPSII/${normalType}/${normalYear}/(\\d+)$`, 'i');
    const records = await Record.find(
      { tender_number: pattern },
      { tender_number: 1 }
    ).lean();

    if (!records || records.length === 0) {
      return res.json({ nextNumber: null });
    }

    let maxSeq = 0;
    for (const r of records) {
      const m = r.tender_number.match(/\/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    }

    if (maxSeq === 0) {
      return res.json({ nextNumber: null });
    }

    const nextSeq = maxSeq + 1;
    const formatted = `WPSII/${normalType}/${normalYear}/${nextSeq}`;

    return res.json({ nextNumber: nextSeq, formatted });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// CHECK TENDER NUMBER EXISTS
// =========================================================

exports.checkNumber = async (req, res, next) => {
  try {
    const { tenderNumber, excludeId } = req.query;
    if (!tenderNumber || !String(tenderNumber).trim()) {
      return res.status(400).json({ message: 'tenderNumber is required' });
    }

    const trimmed = String(tenderNumber).trim();
    const filter = {
      tender_number: new RegExp(`^${trimmed.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i')
    };
    if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
      filter._id = { $ne: excludeId };
    }

    // Case-insensitive exact match (preserves leading-zero distinction: 30 != 030 != 0030)
    const existing = await Record.findOne(filter)
      .select('_id tender_number is_draft workflow_stage description category')
      .lean();

    if (!existing) {
      return res.json({ exists: false, existingRecord: null });
    }

    return res.json({
      exists: true,
      existingRecord: {
        id: existing._id.toString(),
        tenderNumber: existing.tender_number || trimmed,
        isDraft: Boolean(existing.is_draft),
        workflowStage: existing.workflow_stage || 'clerk1_pending',
        description: existing.description || '',
        category: existing.category || ''
      }
    });
  } catch (err) {
    next(err);
  }
};

// =========================================================
// CHECK PL CODE EXISTS (only when a non-empty value is given)
// =========================================================

exports.checkPlCode = async (req, res, next) => {
  try {
    const { plCode, excludeId } = req.query;
    if (!plCode || !String(plCode).trim()) {
      return res.json({ exists: false });
    }

    const trimmed = String(plCode).trim();
    const filter = {
      pl_code: new RegExp(`^${trimmed.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i')
    };
    if (excludeId && mongoose.Types.ObjectId.isValid(excludeId)) {
      filter._id = { $ne: excludeId };
    }

    const existing = await Record.findOne(filter).select('_id tender_number').lean();
    return res.json({ exists: !!existing, tenderNumber: existing?.tender_number || null });
  } catch (err) {
    next(err);
  }
};
