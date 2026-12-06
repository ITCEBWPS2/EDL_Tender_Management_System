const Record = require('../models/Record');
const Committee = require('../models/Committee');
const EmailLog = require('../models/EmailLog');
const { sendBecCommitteeEmails } = require('../utils/becEmailService');

/**
 * GET /api/tenders/:id/bec-emails
 * List all email log entries for a tender.
 */
exports.getTenderBecEmailLogs = async (req, res, next) => {
  try {
    const { id } = req.params;
    const logs = await EmailLog.find({ tenderId: id })
      .sort({ createdAt: -1, sentAt: -1 })
      .lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/tenders/:id/bec-emails/resend
 * Resends appointment emails to committee members.
 * Supports:
 * - req.body.resendAll: boolean (default false: resends only failed and skipped members)
 * - Returns summary with detailed status
 */
exports.resendBecEmails = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { resendAll = false } = req.body || {};

    const tender = await Record.findById(id);
    if (!tender) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    const chairmanName = (tender.tec_chairman || '').trim();
    if (!chairmanName) {
      return res.status(400).json({ message: 'No BEC Committee members are assigned to this tender.' });
    }

    const committeeNumber = (tender.tec_committee_number || tender.tecCommitteeNumber || '').trim();
    const committeeDoc = committeeNumber
      ? await Committee.findOne({ committee_number: committeeNumber })
      : null;

    const committeeData = {
      committeeNumber: committeeNumber || '',
      chairman: tender.tec_chairman || tender.bec?.chairman?.name || committeeDoc?.member1 || '',
      member1: tender.tec_member1 || tender.bec?.member1?.name || committeeDoc?.member2 || '',
      member2: tender.tec_member2 || tender.bec?.member2?.name || committeeDoc?.member3 || '',
      member3: tender.tec_member3 || tender.bec?.member3?.name || committeeDoc?.member4 || '',
      becSlots: tender.bec || null
    };

    let onlySlots = null;
    if (!resendAll) {
      // Find the most recent status for each role to identify only those needing retry (failed or skipped)
      const recentLogs = await EmailLog.find({ tenderId: id })
        .sort({ createdAt: -1, sentAt: -1 })
        .lean();

      const latestStatusBySlot = {};
      for (const log of recentLogs) {
        const normRole = (log.role || '').toLowerCase();
        let slotKey = '';
        if (normRole.includes('chairman')) slotKey = 'chairman';
        else if (normRole.includes('1')) slotKey = 'member1';
        else if (normRole.includes('2')) slotKey = 'member2';
        else if (normRole.includes('3')) slotKey = 'member3';

        if (slotKey && !latestStatusBySlot[slotKey]) {
          latestStatusBySlot[slotKey] = (log.status || '').toLowerCase();
        }
      }

      // If a member has no log yet or is in 'failed', 'skipped', or 'not_sent', include them
      const slotsToRetry = [];
      const checkSlot = (slotKey, memberName) => {
        if (!memberName) return;
        const status = latestStatusBySlot[slotKey];
        if (!status || status === 'failed' || status === 'skipped' || status === 'not_sent') {
          slotsToRetry.push(slotKey);
        }
      };

      checkSlot('chairman', committeeData.chairman);
      checkSlot('member1', committeeData.member1);
      checkSlot('member2', committeeData.member2);
      checkSlot('member3', committeeData.member3);

      if (slotsToRetry.length === 0) {
        return res.json({
          message: 'All committee members have already received their emails successfully.',
          summary: { sent: 0, failed: 0, skipped: 0, total: 0 }
        });
      }

      onlySlots = slotsToRetry;
    }

    const sentByUser = {
      name: req.user?.name || 'User',
      email: req.user?.email || 'unknown',
      designation: req.user?.designation || req.user?.role || 'Procurement',
      phone: req.user?.phone || '',
      role: req.user?.role || '',
      ip: req.ip || req.connection?.remoteAddress || ''
    };

    const summary = await sendBecCommitteeEmails(tender, committeeData, {
      sentByUser,
      onlySlots,
      forceResend: true, // User explicitly clicked Resend
      committeeVersion: `resend_${Date.now()}`
    });

    res.json({
      message: `Resend completed: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped.`,
      summary
    });
  } catch (err) {
    next(err);
  }
};
