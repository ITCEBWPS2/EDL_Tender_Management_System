const mongoose = require('mongoose');
const Record = require('../models/Record');
const AuditLog = require('../models/AuditLog');
const { sendNotification } = require('../utils/notificationHelper');
const { normalizeRole } = require('../config/roles');

/**
 * Stage mapping and ordering:
 * clerk1_pending -> clerk2_pending -> clerk3_pending -> completed
 */

// Helper to check if current user can bypass stage restrictions (admin / super_admin)
const canBypassStage = (role) => {
  const canonical = normalizeRole(role);
  return canonical === 'admin' || canonical === 'super_admin';
};

/**
 * POST /api/tenders/:id/workflow/submit
 * Current stage owner submits the tender:
 * - clerk1 while stage = clerk1_pending -> moves to clerk2_pending
 * - clerk2 while stage = clerk2_pending -> moves to clerk3_pending
 * - clerk3 while stage = clerk3_pending -> moves to completed
 * - admin / super_admin can submit on behalf of the current stage
 */
exports.submitStage = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const record = await Record.findById(id);
    if (!record) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const userRole = normalizeRole(req.user?.role);
    const bypass = canBypassStage(userRole);
    const stage = record.workflow_stage || 'clerk1_pending';

    let nextStage = '';
    let targetRoleNotification = '';
    let notifTitle = '';
    let notifMessage = '';
    let stageLabel = '';

    if (stage === 'clerk1_pending') {
      if (!bypass && userRole !== 'clerk1') {
        return res.status(403).json({ message: 'This record is not at your stage yet.' });
      }

      // Validate Clerk 1 required fields
      const errors = [];
      if (!record.tender_number || !record.tender_number.trim()) errors.push('Tender Number');
      if (!record.category || !record.category.trim()) errors.push('Category');
      if (!record.relevant_to || !record.relevant_to.trim()) errors.push('Relevant to (Unit)');
      if (!record.description || !record.description.trim()) errors.push('Description');

      if (errors.length > 0) {
        return res.status(400).json({
          message: `Cannot submit to Clerk 2. Required fields missing: ${errors.join(', ')}`
        });
      }

      nextStage = 'clerk2_pending';
      targetRoleNotification = 'clerk2';
      stageLabel = 'Clerk 1';
      notifTitle = 'Tender Ready for Review';
      notifMessage = `${record.tender_number} is ready for you. Clerk 1 has completed Tender Details.`;

    } else if (stage === 'clerk2_pending') {
      if (!bypass && userRole !== 'clerk2') {
        if (userRole === 'clerk1') {
          return res.status(403).json({ message: 'You have already submitted this record.' });
        }
        return res.status(403).json({ message: 'This record is not at your stage yet.' });
      }

      // Validate Clerk 2 required fields
      // Clerk 2 fields: approved_date, awarded_supplier / awarded_to
      const hasSupplier = !!(record.awarded_supplier || (record.awarded_to && record.awarded_to.trim()));
      if (!record.approved_date || !hasSupplier) {
        const missing = [];
        if (!record.approved_date) missing.push('Approved Date');
        if (!hasSupplier) missing.push('Awarded Supplier');
        return res.status(400).json({
          message: `Cannot submit to Clerk 3. Required fields missing: ${missing.join(', ')}`
        });
      }

      nextStage = 'clerk3_pending';
      targetRoleNotification = 'clerk3';
      stageLabel = 'Clerk 2';
      notifTitle = 'Tender Ready for Bonds & Status';
      notifMessage = `${record.tender_number} is ready for you. Clerk 2 has completed Award & Bidder Details.`;

    } else if (stage === 'clerk3_pending') {
      if (!bypass && userRole !== 'clerk3') {
        if (userRole === 'clerk1' || userRole === 'clerk2') {
          return res.status(403).json({ message: 'You have already submitted this record.' });
        }
        return res.status(403).json({ message: 'This record is not at your stage yet.' });
      }

      // Validate Clerk 3 required fields: performance_bond_number
      // If Bid Bonds exist (entered by Clerk 1), every bidder's bid bond must be verified before Clerk 3 can complete the record.
      const errors = [];
      if (!record.performance_bond_number || !record.performance_bond_number.trim()) {
        errors.push('Performance Bond Number');
      }

      if (Array.isArray(record.bid_bonds) && record.bid_bonds.length > 0) {
        const unverifiedBidders = record.bid_bonds.filter(b => b.verification?.status !== 'verified');
        if (unverifiedBidders.length > 0) {
          const names = unverifiedBidders.map(b => b.bidderName || b.bidderId || 'Unknown Bidder').join(', ');
          return res.status(400).json({
            message: `Cannot complete record: ${unverifiedBidders.length} bidder(s) have unverified bid bonds (${names}). All bidders must be verified before completing the record.`
          });
        }
      } else if (record.bid_bond_number && record.bid_bond_number.trim()) {
        if (record.bid_bond_verification_status !== 'verified') {
          const currentStatus = record.bid_bond_verification_status || 'pending';
          return res.status(400).json({
            message: `Cannot complete record: Bid Bond verification is currently "${currentStatus}". The Bid Bond must be verified before completing the record.`
          });
        }
      }

      if (errors.length > 0) {
        return res.status(400).json({
          message: `Cannot complete record. Required fields missing: ${errors.join(', ')}`
        });
      }

      nextStage = 'completed';
      targetRoleNotification = 'admin'; // Also super_admin
      stageLabel = 'Clerk 3';
      notifTitle = 'Tender Record Completed';
      notifMessage = `${record.tender_number} has been fully completed by Clerk 3.`;

    } else if (stage === 'completed') {
      return res.status(400).json({ message: 'This tender record is already completed.' });
    }

    // Update workflow stage
    record.workflow_stage = nextStage;
    if (!record.workflow_history) record.workflow_history = [];

    const actionType = nextStage === 'completed' ? 'completed' : 'submitted';
    record.workflow_history.push({
      stage: nextStage,
      action: actionType,
      by: req.user?._id || req.user?.id || null,
      by_name: req.user?.name || 'User',
      by_email: req.user?.email || 'unknown',
      role: userRole,
      note: req.body.note || `Stage submitted by ${req.user?.name || userRole}`,
      at: new Date()
    });

    await record.save();

    // Audit log
    try {
      await AuditLog.create({
        user: req.user?.email || 'unknown',
        type: `workflow:${actionType}`,
        message: `${req.user?.email || 'User'} moved tender ${record.tender_number} from ${stage} to ${nextStage}`,
        ip_address: req.ip || req.connection?.remoteAddress || '',
        ipAddress: req.ip || req.connection?.remoteAddress || '',
        userAgent: req.headers['user-agent'] || ''
      });
    } catch (auditErr) {
      console.error('AuditLog error in submitStage:', auditErr);
    }

    // Send notifications
    if (nextStage === 'completed') {
      // Notify Admin and Super Admin
      await sendNotification({
        role: 'admin',
        title: notifTitle,
        message: notifMessage,
        tenderId: record._id,
        tenderNumber: record.tender_number,
        type: 'workflow'
      });
      await sendNotification({
        role: 'super_admin',
        title: notifTitle,
        message: notifMessage,
        tenderId: record._id,
        tenderNumber: record.tender_number,
        type: 'workflow'
      });
      // Informational to Clerk 1 and Clerk 2
      await sendNotification({
        role: 'clerk1',
        title: notifTitle,
        message: `Tender ${record.tender_number} which you initiated has been finalized.`,
        tenderId: record._id,
        tenderNumber: record.tender_number,
        type: 'workflow'
      });
      await sendNotification({
        role: 'clerk2',
        title: notifTitle,
        message: `Tender ${record.tender_number} has been finalized by Clerk 3.`,
        tenderId: record._id,
        tenderNumber: record.tender_number,
        type: 'workflow'
      });
    } else if (targetRoleNotification) {
      await sendNotification({
        role: targetRoleNotification,
        title: notifTitle,
        message: notifMessage,
        tenderId: record._id,
        tenderNumber: record.tender_number,
        type: 'workflow'
      });
    }

    return res.json({
      success: true,
      message: nextStage === 'completed' ? 'Tender record completed successfully.' : `Sent to ${stageLabel === 'Clerk 1' ? 'Clerk 2' : 'Clerk 3'}.`,
      workflowStage: record.workflow_stage,
      workflowHistory: record.workflow_history
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tenders/:id/workflow/return
 * Admin/super_admin moves stage back one step with a required note:
 * - clerk3_pending -> clerk2_pending
 * - clerk2_pending -> clerk1_pending
 * - completed -> clerk3_pending (reopened)
 */
exports.returnStage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note } = req.body;

    if (!note || !String(note).trim()) {
      return res.status(400).json({ message: 'A return note is required explaining why the record is being returned.' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const record = await Record.findById(id);
    if (!record) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const currentStage = record.workflow_stage || 'clerk1_pending';
    let previousStage = '';
    let targetRole = '';
    let actionType = 'returned';

    if (currentStage === 'completed') {
      previousStage = 'clerk3_pending';
      targetRole = 'clerk3';
      actionType = 'reopened';
    } else if (currentStage === 'clerk3_pending') {
      previousStage = 'clerk2_pending';
      targetRole = 'clerk2';
      actionType = 'returned';
    } else if (currentStage === 'clerk2_pending') {
      previousStage = 'clerk1_pending';
      targetRole = 'clerk1';
      actionType = 'returned';
    } else {
      return res.status(400).json({ message: 'Record is already at the first stage (Clerk 1 pending).' });
    }

    record.workflow_stage = previousStage;
    if (!record.workflow_history) record.workflow_history = [];

    record.workflow_history.push({
      stage: previousStage,
      action: actionType,
      by: req.user?._id || req.user?.id || null,
      by_name: req.user?.name || 'Admin',
      by_email: req.user?.email || 'admin',
      role: normalizeRole(req.user?.role),
      note: String(note).trim(),
      at: new Date()
    });

    await record.save();

    // Audit Log
    try {
      await AuditLog.create({
        user: req.user?.email || 'Admin',
        type: `workflow:${actionType}`,
        message: `${req.user?.email || 'Admin'} ${actionType} tender ${record.tender_number} back to ${previousStage}. Note: ${String(note).trim()}`,
        ip_address: req.ip || req.connection?.remoteAddress || '',
        ipAddress: req.ip || req.connection?.remoteAddress || '',
        userAgent: req.headers['user-agent'] || ''
      });
    } catch (auditErr) {
      console.error('AuditLog error in returnStage:', auditErr);
    }

    // Notify the target clerk
    const notifTitle = actionType === 'reopened' ? 'Tender Record Reopened' : 'Tender Record Returned';
    const notifMessage = `${record.tender_number} has been ${actionType} to you by Admin. Note: ${String(note).trim()}`;

    await sendNotification({
      role: targetRole,
      title: notifTitle,
      message: notifMessage,
      tenderId: record._id,
      tenderNumber: record.tender_number,
      type: 'workflow'
    });

    return res.json({
      success: true,
      message: `Tender returned to ${targetRole}.`,
      workflowStage: record.workflow_stage,
      workflowHistory: record.workflow_history
    });
  } catch (err) {
    next(err);
  }
};
