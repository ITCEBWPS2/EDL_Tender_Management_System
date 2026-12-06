const mongoose = require('mongoose');
const Record = require('../models/Record');
const Staff = require('../models/Staff');
const BecLetter = require('../models/BecLetter');
const Committee = require('../models/Committee');
const AuditLog = require('../utils/auditLogger');
const { normalizeRole } = require('../config/roles');
const becConfig = require('../config/becLetterConfig');
const { extractStaffUnit, formatBecMember } = require('../utils/becMemberFormatter');
const { formatClosingTimeForVariant } = require('../utils/becBidParagraph');
const { generateBecLetterPdf, formatLongDate, formatDotDate, getWeekday } = require('../utils/becLetterPdfGenerator');
const { generateBecLetterDocx } = require('../utils/becLetterDocxGenerator');

/**
 * Default paragraphs generator matching standard BEC appointment letter
 */
function getDefaultBodyParagraphs() {
  return [
    {
      id: 'p1',
      text: 'You are here by appointed to serve as the Chairman of the BEC in respect of the above bid.',
      bold: false,
      underline: false,
      type: 'text'
    },
    {
      id: 'p2',
      text: 'The other members of the BEC are as follows:',
      bold: false,
      underline: false,
      type: 'text'
    },
    {
      id: 'p_members',
      text: '',
      bold: false,
      underline: false,
      type: 'membersBlock'
    },
    {
      id: 'p3',
      text: 'Paper notice published on {paperNoticeDate} and the bids will be closed at {closingTime} on {closingDay} {bidClosingDate}.',
      bold: false,
      underline: false,
      type: 'text'
    },
    {
      id: 'p4',
      text: 'Accordingly, please forward the report of the BEC to Chairman, Provincial Procurement Committee (WPS II) or Director (WPSII) under confidential cover, on or before {reportDueDate}.',
      bold: false,
      underline: false,
      type: 'text'
    }
  ];
}

/**
 * Replace placeholders in text:
 * {tenderNumber}, {tenderDescription}, {bidClosingDate}, {closingTime}, {closingDay},
 * {paperNoticeDate}, {reportDueDate}, {chairmanName}, {chairmanDesignation}, {unitName}
 */
function replacePlaceholders(text, data) {
  if (!text || typeof text !== 'string') return '';
  const formattedChairman = formatBecMember({
    name: data.chairmanName,
    designation: data.chairmanDesignation,
    unit: data.chairmanUnit
  });
  return text
    .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
    .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
    .replace(/\{bidClosingDate\}/g, data.bidClosingDateFormatted || '')
    .replace(/\{closingTime\}/g, data.closingTime || '')
    .replace(/\{closingDay\}/g, data.closingWeekday || '')
    .replace(/\{paperNoticeDate\}/g, data.paperNoticeDateFormatted || '')
    .replace(/\{reportDueDate\}/g, data.reportDueDateFormatted || '')
    .replace(/\{chairman\}/g, formattedChairman)
    .replace(/\{chairmanName\}/g, data.chairmanName || '')
    .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
    .replace(/\{chairmanUnit\}/g, data.chairmanUnit || '')
    .replace(/\{unitName\}/g, data.unitName || '');
}

/**
 * Helper to match staff name with staff collection to auto-lookup designation and staff details.
 * Normalizes prefixes (Eng., Mr., Mrs., Dr.) and spacing to ensure match.
 */
function normalizePersonName(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(/^(eng\.?|mr\.?|mrs\.?|miss\.?|dr\.?)\s*/i, '')
    .replace(/[^a-z0-9]/g, '');
}

async function lookupStaffMember(name) {
  if (!name || typeof name !== 'string') return null;
  const clean = name.trim();
  if (!clean) return null;

  // 1. Direct case-insensitive match
  let found = await Staff.findOne({
    name: { $regex: new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
  }).lean();

  if (found) return found;

  // 2. Partial/fuzzy regex match
  const stripped = clean.replace(/^(eng\.?|mr\.?|mrs\.?|miss\.?|dr\.?)\s*/i, '').trim();
  if (stripped.length >= 3) {
    found = await Staff.findOne({
      name: { $regex: new RegExp(stripped.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
    }).lean();
    if (found) return found;
  }

  // 3. Normalized alphanumeric match
  const normTarget = normalizePersonName(clean);
  if (normTarget.length >= 4) {
    const allStaff = await Staff.find().select('name designation email phone area unit').lean();
    for (const s of allStaff) {
      if (normalizePersonName(s.name) === normTarget) {
        return s;
      }
    }
  }

  return null;
}

async function resolveSection4Slot(tender, committeeDoc, slotKey, legacyKey, commNameKey, commStaffKey) {
  const rawSlot = tender.bec?.[slotKey] || {};
  const commStaff = committeeDoc?.[commStaffKey] || null;
  const legacyName = (tender[legacyKey] || '').trim();
  const commName = (committeeDoc?.[commNameKey] || '').trim();
  const resolvedName = (rawSlot.name || legacyName || commName || '').trim();

  if (!resolvedName) {
    return { staffId: '', name: '', designation: '', unit: '', email: '' };
  }

  // Only perform Staff lookup if any metadata is missing
  let staffDoc = commStaff && typeof commStaff === 'object' ? commStaff : null;
  if (!staffDoc && rawSlot.staffId && mongoose.Types.ObjectId.isValid(String(rawSlot.staffId).trim())) {
    staffDoc = await Staff.findById(String(rawSlot.staffId).trim()).lean().catch(() => null);
  }
  if (!staffDoc && (!rawSlot.designation || !rawSlot.unit || !rawSlot.email)) {
    staffDoc = await lookupStaffMember(resolvedName);
  }

  const staffId = (
    rawSlot.staffId ||
    (staffDoc?._id ? staffDoc._id.toString() : '') ||
    ''
  ).trim();
  const designation = (rawSlot.designation || staffDoc?.designation || '').trim();
  const unit = (rawSlot.unit || extractStaffUnit(staffDoc) || '').trim();
  const email = (rawSlot.email || staffDoc?.email || '').trim();

  return {
    staffId,
    name: resolvedName,
    designation,
    unit,
    email
  };
}

/**
 * Assembles merged BEC letter data for tender
 */
async function getMergedLetterData(tenderId, options = {}) {
  const tender = await Record.findById(tenderId);
  if (!tender) return null;

  const saved = options.resetToTender ? null : await BecLetter.findOne({ tender_id: tenderId });

  // Load committee doc if committee number is present on tender
  let committeeDoc = null;
  const commNum = (tender.tec_committee_number || '').trim();
  if (commNum) {
    committeeDoc = await Committee.findOne({ committee_number: commNum })
      .populate('member1_staff_id member2_staff_id member3_staff_id member4_staff_id')
      .lean();
  }

  // Resolve current Section 4 BEC slots (Single Source of Truth)
  const section4Bec = {
    chairman: await resolveSection4Slot(tender, committeeDoc, 'chairman', 'tec_chairman', 'member1', 'member1_staff_id'),
    member1: await resolveSection4Slot(tender, committeeDoc, 'member1', 'tec_member1', 'member2', 'member2_staff_id'),
    member2: await resolveSection4Slot(tender, committeeDoc, 'member2', 'tec_member2', 'member3', 'member3_staff_id'),
    member3: await resolveSection4Slot(tender, committeeDoc, 'member3', 'tec_member3', 'member4', 'member4_staff_id')
  };

  // Merge Section 4 with saved BecLetter using per-field overridden flags
  const overriddenSet = new Set();
  const mergedSlots = {};
  const useSyncTracking = Boolean(saved && saved.has_bec_sync_tracking && !options.resetToTender);
  const savedOverridden = new Set(Array.isArray(saved?.overridden_fields) ? saved.overridden_fields : []);

  for (const slotKey of ['chairman', 'member1', 'member2', 'member3']) {
    const s4 = section4Bec[slotKey];
    if (!saved || options.resetToTender) {
      mergedSlots[slotKey] = { ...s4 };
    } else if (useSyncTracking) {
      const nameOv = savedOverridden.has(`${slotKey}.name`);
      const desigOv = savedOverridden.has(`${slotKey}.designation`);
      const unitOv = savedOverridden.has(`${slotKey}.unit`);
      if (nameOv) overriddenSet.add(`${slotKey}.name`);
      if (desigOv) overriddenSet.add(`${slotKey}.designation`);
      if (unitOv) overriddenSet.add(`${slotKey}.unit`);

      mergedSlots[slotKey] = {
        staffId: nameOv ? (saved[`${slotKey}_staff_id`] || '') : s4.staffId,
        name: nameOv ? (saved[`${slotKey}_name`] || '') : s4.name,
        designation: desigOv ? (saved[`${slotKey}_designation`] || '') : s4.designation,
        unit: unitOv ? (saved[`${slotKey}_unit`] || '') : s4.unit,
        email: nameOv ? (saved[`${slotKey}_email`] || '') : s4.email
      };
    } else {
      // Legacy saved letter without sync tracking: preserve stored text, fill missing unit when name matches
      const savedName = (saved[`${slotKey}_name`] || '').trim();
      const savedDesig = (saved[`${slotKey}_designation`] || '').trim();
      const savedUnit = (saved[`${slotKey}_unit`] || '').trim();
      const resolvedName = savedName || s4.name;
      const resolvedDesig = savedDesig || s4.designation;
      const samePerson = !savedName || savedName.toLowerCase() === s4.name.toLowerCase();
      const resolvedUnit = savedUnit || (samePerson ? s4.unit : '');

      if (savedName && s4.name && savedName !== s4.name) overriddenSet.add(`${slotKey}.name`);
      if (savedDesig && s4.designation && savedDesig !== s4.designation) overriddenSet.add(`${slotKey}.designation`);
      if (savedUnit && s4.unit && savedUnit !== s4.unit) overriddenSet.add(`${slotKey}.unit`);

      mergedSlots[slotKey] = {
        staffId: samePerson ? s4.staffId : (saved[`${slotKey}_staff_id`] || ''),
        name: resolvedName,
        designation: resolvedDesig,
        unit: resolvedUnit,
        email: samePerson ? s4.email : (saved[`${slotKey}_email`] || '')
      };
    }
  }

  const chairmanName = mergedSlots.chairman.name;
  const chairmanDesig = mergedSlots.chairman.designation;
  const chairmanUnit = mergedSlots.chairman.unit;
  const member1Name = mergedSlots.member1.name;
  const member1Desig = mergedSlots.member1.designation;
  const member1Unit = mergedSlots.member1.unit;
  const member2Name = mergedSlots.member2.name;
  const member2Desig = mergedSlots.member2.designation;
  const member2Unit = mergedSlots.member2.unit;
  const member3Name = mergedSlots.member3.name;
  const member3Desig = mergedSlots.member3.designation;
  const member3Unit = mergedSlots.member3.unit;

  // Tender raw dates
  const bidStartDate = tender.bid_start_date || null;
  const bidOpenDate = tender.bid_open_date || null;
  const bidClosingDate = tender.bid_closing_date || null;
  const fileSentToTecDate = tender.file_sent_to_tec_date || null;

  // Letter-level tender field overrides (saved only on BecLetter, never modifying Record)
  const effectiveTenderNumber = (!options.resetToTender && saved?.tender_number !== undefined && saved?.tender_number !== null && saved?.tender_number !== '')
    ? saved.tender_number
    : (tender.tender_number || '');

  const effectiveTenderDescription = (!options.resetToTender && saved?.tender_description !== undefined && saved?.tender_description !== null)
    ? saved.tender_description
    : (tender.description || '');

  // Paper Notice Date: defaults to bid_start_date
  const paperNoticeDate = (saved?.paper_notice_date && !options.resetToTender)
    ? saved.paper_notice_date
    : (tender.paper_notice_date || bidStartDate || null);

  const bidCallingVariant = (!options.resetToTender && saved?.bid_calling_variant === 'emailed')
    ? 'emailed'
    : 'paper';

  const emailedDate = (!options.resetToTender && saved?.emailed_date)
    ? saved.emailed_date
    : (bidStartDate || null);

  // Effective bid closing/opening date:
  // Prefer letter override if saved, else tender's bid_closing_date, else bid_open_date fallback
  const effectiveClosingDate = (saved?.bid_closing_date && !options.resetToTender)
    ? saved.bid_closing_date
    : (bidClosingDate || bidOpenDate || null);

  // Report Due Date calculation:
  // Rule: closing date + 14 days, or file sent to tec + 14 days, or open date + 14 days, or today + 14 days
  let calculatedDueDate = null;
  const baseDateForDue = effectiveClosingDate || fileSentToTecDate || bidStartDate;
  if (baseDateForDue) {
    calculatedDueDate = new Date(new Date(baseDateForDue).getTime() + 14 * 24 * 60 * 60 * 1000);
  } else {
    calculatedDueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  }

  const reportDueDate = (saved?.report_due_date && !options.resetToTender)
    ? saved.report_due_date
    : calculatedDueDate;

  const letterDate = (saved?.letter_date && !options.resetToTender)
    ? saved.letter_date
    : new Date();

  const bodyParagraphs = (saved?.body_paragraphs && saved.body_paragraphs.length > 0 && !options.resetToTender)
    ? saved.body_paragraphs
    : getDefaultBodyParagraphs();

  const showMembersBlock = (saved?.show_members_block !== undefined && !options.resetToTender)
    ? Boolean(saved.show_members_block)
    : true;

  const subjectLine1 = (saved?.subject_line1 && !options.resetToTender)
    ? saved.subject_line1
    : 'Appointment of Bid Evaluation Committee';

  const defaultSubj2 = `Tender for ${effectiveTenderDescription || ''}`;
  const subjectLine2 = (saved?.subject_line2 !== undefined && !options.resetToTender)
    ? saved.subject_line2
    : defaultSubj2;

  // Check if tender has committee members in DB
  const hasCommittee = Boolean(
    (tender.tec_chairman && tender.tec_chairman.trim()) ||
    (tender.tec_member1 && tender.tec_member1.trim()) ||
    (committeeDoc?.member1 && committeeDoc.member1.trim()) ||
    (saved?.chairman_name && saved.chairman_name.trim())
  );

  return {
    tenderId: tender._id.toString(),
    tenderNumber: effectiveTenderNumber,
    tenderDescription: effectiveTenderDescription,
    unitName: tender.relevant_to || '',
    category: tender.category || '',
    hasCommittee,
    committeeNumber: commNum || '',
    // Raw Tender Dates for frontend comparison & warning display
    tenderDates: {
      bidStartDate,
      bidOpenDate,
      bidClosingDate,
      fileSentToTecDate,
      paperNoticeDate: tender.paper_notice_date || null
    },
    letterDate: letterDate,
    letterDateLong: formatLongDate(letterDate),
    referenceNo: (saved?.reference_no && !options.resetToTender) ? saved.reference_no : becConfig.defaultReferenceNo,
    subjectLine1,
    subjectLine2,
    copyToText: (saved?.copy_to_text !== undefined && !options.resetToTender) ? saved.copy_to_text : '',
    showMembersBlock,
    bodyParagraphs,
    chairmanName: chairmanName.trim(),
    chairmanDesignation: (chairmanDesig || '').trim(),
    chairmanUnit: (chairmanUnit || '').trim(),
    chairmanEmail: mergedSlots.chairman.email || '',
    chairmanStaffId: mergedSlots.chairman.staffId || '',
    member1Name: member1Name.trim(),
    member1Designation: (member1Desig || '').trim(),
    member1Unit: (member1Unit || '').trim(),
    member1Email: mergedSlots.member1.email || '',
    member1StaffId: mergedSlots.member1.staffId || '',
    member2Name: member2Name.trim(),
    member2Designation: (member2Desig || '').trim(),
    member2Unit: (member2Unit || '').trim(),
    member2Email: mergedSlots.member2.email || '',
    member2StaffId: mergedSlots.member2.staffId || '',
    member3Name: member3Name.trim(),
    member3Designation: (member3Desig || '').trim(),
    member3Unit: (member3Unit || '').trim(),
    member3Email: mergedSlots.member3.email || '',
    member3StaffId: mergedSlots.member3.staffId || '',
    section4Bec,
    becOverridden: Array.from(overriddenSet),
    paperNoticeDate: paperNoticeDate,
    paperNoticeDateFormatted: formatDotDate(paperNoticeDate),
    emailedDate: emailedDate,
    emailedDateFormatted: formatDotDate(emailedDate),
    bidCallingVariant,
    closingTime: (saved?.closing_time && !options.resetToTender) ? saved.closing_time : becConfig.defaultClosingTime,
    bidClosingDate: effectiveClosingDate,
    bidClosingDateFormatted: formatDotDate(effectiveClosingDate),
    closingDay: (!options.resetToTender && saved?.closing_day) ? saved.closing_day : getWeekday(effectiveClosingDate),
    closingWeekday: (!options.resetToTender && saved?.closing_day) ? saved.closing_day : getWeekday(effectiveClosingDate),
    reportDueDate: reportDueDate,
    reportDueDateFormatted: formatDotDate(reportDueDate),
    signatoryName: (saved?.signatory_name && !options.resetToTender) ? saved.signatory_name : becConfig.defaultSignatoryName,
    signatoryTitle: (saved?.signatory_title && !options.resetToTender) ? saved.signatory_title : becConfig.defaultSignatoryTitle,
    signatoryOffice: (saved?.signatory_office && !options.resetToTender) ? saved.signatory_office : becConfig.defaultSignatoryOffice,
    footerRef: (saved?.footer_ref && !options.resetToTender) ? saved.footer_ref : becConfig.defaultFooterRef,
    officeAddress: (saved?.office_address && saved.office_address.length > 0 && !options.resetToTender)
      ? saved.office_address
      : becConfig.officeAddress,
    generatedBy: saved?.generated_by || '',
    generatedAt: saved?.generated_at || null,
    isSaved: Boolean(saved)
  };
}

/**
 * GET /api/tenders/:id/bec-letter
 * Returns merged letter data (tender data + saved letter details)
 */
exports.getBecLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const resetToTender = req.query.reset === 'true' || req.query.reset === '1';
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const letterData = await getMergedLetterData(id, { resetToTender });
    if (!letterData) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    return res.json(letterData);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/tenders/:id/bec-letter
 * Saves Letter Details
 * Validation: valid dates, reportDueDate, required: chairman, tender number
 */
exports.saveBecLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const tender = await Record.findById(id);
    if (!tender) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const canonicalRole = normalizeRole(req.user?.role);
    const isClerk = ['clerk1', 'clerk2', 'clerk3'].includes(canonicalRole);
    const existingLetter = await BecLetter.findOne({ tender_id: id }).lean();

    const {
      tenderNumber,
      tenderDescription,
      bidClosingDate,
      letterDate,
      referenceNo,
      subjectLine1,
      subjectLine2,
      copyToText,
      showMembersBlock,
      bodyParagraphs,
      chairmanName,
      chairmanDesignation,
      chairmanUnit,
      chairmanEmail,
      chairmanStaffId,
      member1Name,
      member1Designation,
      member1Unit,
      member1Email,
      member1StaffId,
      member2Name,
      member2Designation,
      member2Unit,
      member2Email,
      member2StaffId,
      member3Name,
      member3Designation,
      member3Unit,
      member3Email,
      member3StaffId,
      becOverridden,
      paperNoticeDate,
      emailedDate,
      bidCallingVariant,
      closingTime,
      closingDay,
      reportDueDate,
      signatoryName,
      signatoryTitle,
      signatoryOffice,
      footerRef,
      officeAddress
    } = req.body;

    // Validation
    const effectiveChairman = (chairmanName || tender.tec_chairman || '').trim();
    if (!effectiveChairman) {
      return res.status(400).json({ message: 'BEC Chairman is required.' });
    }

    let resolvedTenderNumber = existingLetter?.tender_number || tender.tender_number;
    let resolvedTenderDescription = existingLetter?.tender_description;
    let parsedBidClosingDate = null;

    if (isClerk) {
      if (tenderNumber !== undefined) {
        const trimmedNo = String(tenderNumber).trim();
        if (!trimmedNo) {
          return res.status(400).json({ message: 'Tender Number is required.' });
        }
        resolvedTenderNumber = trimmedNo;
      }
      if (tenderDescription !== undefined) {
        resolvedTenderDescription = String(tenderDescription).trim();
      }
      if (bidClosingDate !== undefined) {
        const rawClosing = bidClosingDate ? String(bidClosingDate).trim() : '';
        if (!rawClosing) {
          return res.status(400).json({ message: 'Bid Closing Date is required.' });
        }
        parsedBidClosingDate = new Date(rawClosing);
        if (isNaN(parsedBidClosingDate.getTime())) {
          return res.status(400).json({ message: 'Invalid Bid Closing Date.' });
        }
      }
    }

    if (!resolvedTenderNumber) {
      return res.status(400).json({ message: 'Tender Number is required.' });
    }

    // Dates validation
    let parsedLetterDate = letterDate ? new Date(letterDate) : new Date();
    if (isNaN(parsedLetterDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Letter Date.' });
    }

    let parsedPaperNoticeDate = paperNoticeDate ? new Date(paperNoticeDate) : null;
    if (paperNoticeDate && isNaN(parsedPaperNoticeDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Paper Notice Date.' });
    }

    let parsedEmailedDate = emailedDate ? new Date(emailedDate) : null;
    if (emailedDate && isNaN(parsedEmailedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Letters Emailed Date.' });
    }

    const resolvedVariant = bidCallingVariant === 'emailed' ? 'emailed' : 'paper';

    let parsedReportDueDate = reportDueDate ? new Date(reportDueDate) : null;
    if (reportDueDate && isNaN(parsedReportDueDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Report Due Date.' });
    }

    // If reportDueDate provided and effective bidClosingDate exists, ensure logical date order
    const effectiveClosingForValidation = parsedBidClosingDate || existingLetter?.bid_closing_date || tender.bid_closing_date;
    if (parsedReportDueDate && effectiveClosingForValidation) {
      const closingD = new Date(effectiveClosingForValidation);
      // Strip hours for date-only comparison
      closingD.setHours(0, 0, 0, 0);
      const dueD = new Date(parsedReportDueDate);
      dueD.setHours(0, 0, 0, 0);
      if (dueD < closingD) {
        return res.status(400).json({
          message: 'Report Due Date should be on or after the Bid Closing Date.'
        });
      }
    }

    // Also update tender's paper_notice_date if specified
    if (parsedPaperNoticeDate) {
      tender.paper_notice_date = parsedPaperNoticeDate;
      await tender.save();
    }

    // Body Paragraphs validation & sanitization
    let validatedParagraphs = undefined;
    if (Array.isArray(bodyParagraphs)) {
      if (bodyParagraphs.length > 20) {
        return res.status(400).json({ message: 'Maximum 20 body paragraphs allowed.' });
      }
      validatedParagraphs = [];
      for (let i = 0; i < bodyParagraphs.length; i++) {
        const p = bodyParagraphs[i];
        if (!p || typeof p !== 'object') continue;
        const pType = p.type === 'membersBlock' ? 'membersBlock' : 'text';
        let rawText = typeof p.text === 'string' ? p.text : '';
        // Strip HTML / scripts while keeping line breaks
        let sanitizedText = rawText.replace(/<[^>]*>?/gm, '');
        if (sanitizedText.length > 2000) {
          return res.status(400).json({
            message: `Paragraph ${i + 1} exceeds maximum length of 2000 characters.`
          });
        }
        const validSpaceAfter = ['none', 'small', 'normal', 'large'].includes(p.spaceAfter)
          ? p.spaceAfter
          : 'normal';
        validatedParagraphs.push({
          id: p.id ? String(p.id) : `p_${Date.now()}_${i}`,
          text: sanitizedText,
          bold: Boolean(p.bold),
          underline: Boolean(p.underline),
          type: pType,
          spaceAfter: validSpaceAfter
        });
      }
    }

    const updateDoc = {
      tender_id: tender._id,
      letter_date: parsedLetterDate,
      reference_no: (referenceNo || becConfig.defaultReferenceNo).trim(),
      subject_line1: (subjectLine1 || 'Appointment of Bid Evaluation Committee').trim(),
      subject_line2: subjectLine2 !== undefined
        ? String(subjectLine2).trim()
        : `Tender for ${resolvedTenderDescription !== undefined ? resolvedTenderDescription : (tender.description || '')}`,
      copy_to_text: copyToText !== undefined ? String(copyToText).trim() : '',
      show_members_block: showMembersBlock !== undefined ? Boolean(showMembersBlock) : true,
      chairman_name: effectiveChairman,
      chairman_designation: (chairmanDesignation || '').trim(),
      chairman_unit: (chairmanUnit || '').trim(),
      chairman_email: (chairmanEmail || '').trim(),
      chairman_staff_id: (chairmanStaffId || '').trim(),
      member1_name: (member1Name !== undefined ? member1Name : (tender.tec_member1 || '')).trim(),
      member1_designation: (member1Designation || '').trim(),
      member1_unit: (member1Unit || '').trim(),
      member1_email: (member1Email || '').trim(),
      member1_staff_id: (member1StaffId || '').trim(),
      member2_name: (member2Name !== undefined ? member2Name : (tender.tec_member2 || '')).trim(),
      member2_designation: (member2Designation || '').trim(),
      member2_unit: (member2Unit || '').trim(),
      member2_email: (member2Email || '').trim(),
      member2_staff_id: (member2StaffId || '').trim(),
      member3_name: (member3Name !== undefined ? member3Name : (tender.tec_member3 || '')).trim(),
      member3_designation: (member3Designation || '').trim(),
      member3_unit: (member3Unit || '').trim(),
      member3_email: (member3Email || '').trim(),
      member3_staff_id: (member3StaffId || '').trim(),
      has_bec_sync_tracking: true,
      paper_notice_date: parsedPaperNoticeDate || tender.bid_start_date || null,
      emailed_date: parsedEmailedDate || null,
      bid_calling_variant: resolvedVariant,
      closing_time: (closingTime || becConfig.defaultClosingTime).trim(),
      closing_day: closingDay !== undefined ? String(closingDay).trim() : (existingLetter?.closing_day || ''),
      report_due_date: parsedReportDueDate,
      signatory_name: (signatoryName || becConfig.defaultSignatoryName).trim(),
      signatory_title: (signatoryTitle || becConfig.defaultSignatoryTitle).trim(),
      signatory_office: (signatoryOffice || becConfig.defaultSignatoryOffice).trim(),
      footer_ref: (footerRef || becConfig.defaultFooterRef).trim(),
      generated_by: req.user?.email || req.user?.name || 'Clerk 1',
      generated_at: new Date()
    };

    if (isClerk) {
      if (tenderNumber !== undefined) {
        updateDoc.tender_number = resolvedTenderNumber;
      }
      if (tenderDescription !== undefined) {
        updateDoc.tender_description = resolvedTenderDescription;
      }
      if (parsedBidClosingDate) {
        updateDoc.bid_closing_date = parsedBidClosingDate;
      }
    }

    if (Array.isArray(becOverridden)) {
      updateDoc.overridden_fields = becOverridden
        .map(v => String(v || '').trim())
        .filter(Boolean);
    } else if (existingLetter && Array.isArray(existingLetter.overridden_fields)) {
      updateDoc.overridden_fields = existingLetter.overridden_fields;
    } else {
      updateDoc.overridden_fields = [];
    }

    if (validatedParagraphs !== undefined) {
      updateDoc.body_paragraphs = validatedParagraphs;
    }

    if (Array.isArray(officeAddress) && officeAddress.length > 0) {
      updateDoc.office_address = officeAddress;
    }

    const saved = await BecLetter.findOneAndUpdate(
      { tender_id: tender._id },
      { $set: updateDoc },
      { new: true, upsert: true }
    );

    // Audit Log entry on save
    await AuditLog.create({
      user: req.user?.name || req.user?.email || 'System',
      type: 'save',
      message: `Saved BEC Appointment Letter for Tender ${resolvedTenderNumber}`
    }, req).catch(err => console.error('AuditLog error:', err.message));

    const merged = await getMergedLetterData(tender._id);
    return res.json({
      message: 'BEC Appointment Letter details saved successfully.',
      data: merged
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET / POST /api/tenders/:id/bec-letter/download?format=pdf|docx
 * Generates and downloads the BEC letter in PDF or Word.
 * Supports unsaved form state via POST body, or saved/tender state via GET.
 */
exports.downloadBecLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = String(req.query.format || req.body?.format || 'pdf').toLowerCase();

    if (!['pdf', 'docx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Allowed formats: pdf, docx' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    let letterData = await getMergedLetterData(id);
    if (!letterData) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    if (req.method === 'POST' && req.body && typeof req.body === 'object') {
      const canonicalRole = normalizeRole(req.user?.role);
      const isClerk = ['clerk1', 'clerk2', 'clerk3'].includes(canonicalRole);
      const b = req.body;

      let effectiveTenderNumber = letterData.tenderNumber;
      let effectiveTenderDescription = letterData.tenderDescription;
      let effectiveBidClosingDate = letterData.bidClosingDate;

      if (isClerk) {
        if (b.tenderNumber !== undefined) {
          const trimmedNo = String(b.tenderNumber).trim();
          if (!trimmedNo) {
            return res.status(400).json({ message: 'Tender Number is required.' });
          }
          effectiveTenderNumber = trimmedNo;
        }
        if (b.tenderDescription !== undefined) {
          effectiveTenderDescription = String(b.tenderDescription).trim();
        }
        if (b.bidClosingDate !== undefined) {
          const rawClosing = b.bidClosingDate ? String(b.bidClosingDate).trim() : '';
          if (!rawClosing) {
            return res.status(400).json({ message: 'Bid Closing Date is required.' });
          }
          const parsedClosing = new Date(rawClosing);
          if (isNaN(parsedClosing.getTime())) {
            return res.status(400).json({ message: 'Invalid Bid Closing Date.' });
          }
          effectiveBidClosingDate = rawClosing;
        }
      }

      const nextLetterDate = b.letterDate !== undefined ? b.letterDate : letterData.letterDate;
      const nextPaperNoticeDate = b.paperNoticeDate !== undefined ? b.paperNoticeDate : letterData.paperNoticeDate;
      const nextEmailedDate = b.emailedDate !== undefined ? b.emailedDate : letterData.emailedDate;
      const nextVariant = b.bidCallingVariant === 'emailed' ? 'emailed' : (b.bidCallingVariant === 'paper' ? 'paper' : letterData.bidCallingVariant);
      const nextReportDueDate = b.reportDueDate !== undefined ? b.reportDueDate : letterData.reportDueDate;

      letterData = {
        ...letterData,
        tenderNumber: effectiveTenderNumber,
        tenderDescription: effectiveTenderDescription,
        bidClosingDate: effectiveBidClosingDate,
        bidClosingDateFormatted: formatDotDate(effectiveBidClosingDate),
        closingDay: b.closingDay !== undefined ? String(b.closingDay).trim() : (b.closingWeekday !== undefined ? String(b.closingWeekday).trim() : letterData.closingDay),
        closingWeekday: b.closingDay !== undefined ? String(b.closingDay).trim() : (b.closingWeekday !== undefined ? String(b.closingWeekday).trim() : letterData.closingWeekday),
        letterDate: nextLetterDate,
        letterDateLong: formatLongDate(nextLetterDate),
        referenceNo: b.referenceNo !== undefined ? String(b.referenceNo).trim() : letterData.referenceNo,
        subjectLine1: b.subjectLine1 !== undefined ? String(b.subjectLine1).trim() : letterData.subjectLine1,
        subjectLine2: b.subjectLine2 !== undefined ? String(b.subjectLine2).trim() : letterData.subjectLine2,
        copyToText: b.copyToText !== undefined ? String(b.copyToText).trim() : letterData.copyToText,
        showMembersBlock: b.showMembersBlock !== undefined ? Boolean(b.showMembersBlock) : letterData.showMembersBlock,
        bodyParagraphs: Array.isArray(b.bodyParagraphs) ? b.bodyParagraphs : letterData.bodyParagraphs,
        chairmanName: b.chairmanName !== undefined ? String(b.chairmanName).trim() : letterData.chairmanName,
        chairmanDesignation: b.chairmanDesignation !== undefined ? String(b.chairmanDesignation).trim() : letterData.chairmanDesignation,
        chairmanUnit: b.chairmanUnit !== undefined ? String(b.chairmanUnit).trim() : letterData.chairmanUnit,
        member1Name: b.member1Name !== undefined ? String(b.member1Name).trim() : letterData.member1Name,
        member1Designation: b.member1Designation !== undefined ? String(b.member1Designation).trim() : letterData.member1Designation,
        member1Unit: b.member1Unit !== undefined ? String(b.member1Unit).trim() : letterData.member1Unit,
        member2Name: b.member2Name !== undefined ? String(b.member2Name).trim() : letterData.member2Name,
        member2Designation: b.member2Designation !== undefined ? String(b.member2Designation).trim() : letterData.member2Designation,
        member2Unit: b.member2Unit !== undefined ? String(b.member2Unit).trim() : letterData.member2Unit,
        member3Name: b.member3Name !== undefined ? String(b.member3Name).trim() : letterData.member3Name,
        member3Designation: b.member3Designation !== undefined ? String(b.member3Designation).trim() : letterData.member3Designation,
        member3Unit: b.member3Unit !== undefined ? String(b.member3Unit).trim() : letterData.member3Unit,
        paperNoticeDate: nextPaperNoticeDate,
        paperNoticeDateFormatted: formatDotDate(nextPaperNoticeDate),
        emailedDate: nextEmailedDate,
        emailedDateFormatted: formatDotDate(nextEmailedDate),
        bidCallingVariant: nextVariant,
        closingTime: b.closingTime !== undefined ? String(b.closingTime).trim() : letterData.closingTime,
        reportDueDate: nextReportDueDate,
        reportDueDateFormatted: formatDotDate(nextReportDueDate),
        signatoryName: b.signatoryName !== undefined ? String(b.signatoryName).trim() : letterData.signatoryName,
        signatoryTitle: b.signatoryTitle !== undefined ? String(b.signatoryTitle).trim() : letterData.signatoryTitle,
        signatoryOffice: b.signatoryOffice !== undefined ? String(b.signatoryOffice).trim() : letterData.signatoryOffice,
        footerRef: b.footerRef !== undefined ? String(b.footerRef).trim() : letterData.footerRef,
        officeAddress: Array.isArray(b.officeAddress) && b.officeAddress.length > 0 ? b.officeAddress : letterData.officeAddress
      };
    }

    const sanitizedTenderNum = (letterData.tenderNumber || 'Tender').replace(/[\/\\:]/g, '-');
    const filename = `BEC_Letter_${sanitizedTenderNum}.${format}`;

    // Audit log on download
    await AuditLog.create({
      user: req.user?.name || req.user?.email || 'System',
      type: 'download',
      message: `Downloaded BEC Appointment Letter for Tender ${letterData.tenderNumber} (${format.toUpperCase()})`
    }, req).catch(err => console.error('AuditLog error:', err.message));

    if (format === 'pdf') {
      const pdfBuffer = await generateBecLetterPdf(letterData);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdfBuffer);
    } else {
      const docxBuffer = await generateBecLetterDocx(letterData);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(docxBuffer);
    }
  } catch (err) {
    next(err);
  }
};
