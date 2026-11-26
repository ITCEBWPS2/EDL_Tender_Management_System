const mongoose = require('mongoose');
const Record = require('../models/Record');
const Staff = require('../models/Staff');
const BecLetter = require('../models/BecLetter');
const Committee = require('../models/Committee');
const AuditLog = require('../utils/auditLogger');
const becConfig = require('../config/becLetterConfig');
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
  return text
    .replace(/\{tenderNumber\}/g, data.tenderNumber || '')
    .replace(/\{tenderDescription\}/g, data.tenderDescription || '')
    .replace(/\{bidClosingDate\}/g, data.bidClosingDateFormatted || '')
    .replace(/\{closingTime\}/g, data.closingTime || '')
    .replace(/\{closingDay\}/g, data.closingWeekday || '')
    .replace(/\{paperNoticeDate\}/g, data.paperNoticeDateFormatted || '')
    .replace(/\{reportDueDate\}/g, data.reportDueDateFormatted || '')
    .replace(/\{chairmanName\}/g, data.chairmanName || '')
    .replace(/\{chairmanDesignation\}/g, data.chairmanDesignation || '')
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
    const allStaff = await Staff.find().select('name designation email phone').lean();
    for (const s of allStaff) {
      if (normalizePersonName(s.name) === normTarget) {
        return s;
      }
    }
  }

  return null;
}

async function lookupStaffDesignation(name) {
  const member = await lookupStaffMember(name);
  return member?.designation || '';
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

  // Names from tender, committeeDoc, or saved letter
  const chairmanName = (saved?.chairman_name !== undefined && saved?.chairman_name !== '')
    ? saved.chairman_name
    : (tender.tec_chairman || committeeDoc?.member1 || '');

  const member1Name = (saved?.member1_name !== undefined && saved?.member1_name !== '')
    ? saved.member1_name
    : (tender.tec_member1 || committeeDoc?.member2 || '');

  const member2Name = (saved?.member2_name !== undefined && saved?.member2_name !== '')
    ? saved.member2_name
    : (tender.tec_member2 || committeeDoc?.member3 || '');

  const member3Name = (saved?.member3_name !== undefined && saved?.member3_name !== '')
    ? saved.member3_name
    : (tender.tec_member3 || committeeDoc?.member4 || '');

  // Designations: if saved is empty or reset requested, auto-lookup from committeeDoc staff or Staff collection
  let chairmanDesig = saved?.chairman_designation;
  if (!chairmanDesig || options.resetToTender) {
    chairmanDesig = committeeDoc?.member1_staff_id?.designation || await lookupStaffDesignation(chairmanName);
  }

  let member1Desig = saved?.member1_designation;
  if (!member1Desig || options.resetToTender) {
    member1Desig = committeeDoc?.member2_staff_id?.designation || await lookupStaffDesignation(member1Name);
  }

  let member2Desig = saved?.member2_designation;
  if (!member2Desig || options.resetToTender) {
    member2Desig = committeeDoc?.member3_staff_id?.designation || await lookupStaffDesignation(member2Name);
  }

  let member3Desig = saved?.member3_designation;
  if (!member3Desig || options.resetToTender) {
    member3Desig = committeeDoc?.member4_staff_id?.designation || await lookupStaffDesignation(member3Name);
  }

  // Tender raw dates
  const bidStartDate = tender.bid_start_date || null;
  const bidOpenDate = tender.bid_open_date || null;
  const bidClosingDate = tender.bid_closing_date || null;
  const fileSentToTecDate = tender.file_sent_to_tec_date || null;

  // Paper Notice Date: defaults to bid_start_date
  const paperNoticeDate = (saved?.paper_notice_date && !options.resetToTender)
    ? saved.paper_notice_date
    : (tender.paper_notice_date || bidStartDate || null);

  // Effective bid closing/opening date:
  // If bid_closing_date is not set, use bid_open_date as fallback
  const effectiveClosingDate = bidClosingDate || bidOpenDate || null;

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

  const defaultSubj2 = `Tender for ${tender.description || ''}`;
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
    tenderNumber: tender.tender_number || '',
    tenderDescription: tender.description || '',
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
    member1Name: member1Name.trim(),
    member1Designation: (member1Desig || '').trim(),
    member2Name: member2Name.trim(),
    member2Designation: (member2Desig || '').trim(),
    member3Name: member3Name.trim(),
    member3Designation: (member3Desig || '').trim(),
    paperNoticeDate: paperNoticeDate,
    paperNoticeDateFormatted: formatDotDate(paperNoticeDate),
    closingTime: (saved?.closing_time && !options.resetToTender) ? saved.closing_time : becConfig.defaultClosingTime,
    bidClosingDate: effectiveClosingDate,
    bidClosingDateFormatted: formatDotDate(effectiveClosingDate),
    closingWeekday: getWeekday(effectiveClosingDate),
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

    const {
      letterDate,
      referenceNo,
      subjectLine1,
      subjectLine2,
      copyToText,
      showMembersBlock,
      bodyParagraphs,
      chairmanName,
      chairmanDesignation,
      member1Name,
      member1Designation,
      member2Name,
      member2Designation,
      member3Name,
      member3Designation,
      paperNoticeDate,
      closingTime,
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

    if (!tender.tender_number) {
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

    let parsedReportDueDate = reportDueDate ? new Date(reportDueDate) : null;
    if (reportDueDate && isNaN(parsedReportDueDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Report Due Date.' });
    }

    // If reportDueDate provided and tender has bidClosingDate, ensure logical date order
    if (parsedReportDueDate && tender.bid_closing_date) {
      const closingD = new Date(tender.bid_closing_date);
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
        validatedParagraphs.push({
          id: p.id ? String(p.id) : `p_${Date.now()}_${i}`,
          text: sanitizedText,
          bold: Boolean(p.bold),
          underline: Boolean(p.underline),
          type: pType
        });
      }
    }

    const updateDoc = {
      tender_id: tender._id,
      letter_date: parsedLetterDate,
      reference_no: (referenceNo || becConfig.defaultReferenceNo).trim(),
      subject_line1: (subjectLine1 || 'Appointment of Bid Evaluation Committee').trim(),
      subject_line2: subjectLine2 !== undefined ? String(subjectLine2).trim() : `Tender for ${tender.description || ''}`,
      copy_to_text: copyToText !== undefined ? String(copyToText).trim() : '',
      show_members_block: showMembersBlock !== undefined ? Boolean(showMembersBlock) : true,
      chairman_name: effectiveChairman,
      chairman_designation: (chairmanDesignation || '').trim(),
      member1_name: (member1Name || tender.tec_member1 || '').trim(),
      member1_designation: (member1Designation || '').trim(),
      member2_name: (member2Name || tender.tec_member2 || '').trim(),
      member2_designation: (member2Designation || '').trim(),
      member3_name: (member3Name || tender.tec_member3 || '').trim(),
      member3_designation: (member3Designation || '').trim(),
      paper_notice_date: parsedPaperNoticeDate || tender.bid_start_date || null,
      closing_time: (closingTime || becConfig.defaultClosingTime).trim(),
      report_due_date: parsedReportDueDate,
      signatory_name: (signatoryName || becConfig.defaultSignatoryName).trim(),
      signatory_title: (signatoryTitle || becConfig.defaultSignatoryTitle).trim(),
      signatory_office: (signatoryOffice || becConfig.defaultSignatoryOffice).trim(),
      footer_ref: (footerRef || becConfig.defaultFooterRef).trim(),
      generated_by: req.user?.email || req.user?.name || 'Clerk 1',
      generated_at: new Date()
    };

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
      message: `Saved BEC Appointment Letter for Tender ${tender.tender_number}`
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
 * GET /api/tenders/:id/bec-letter/download?format=pdf|docx
 * Generates and downloads the BEC letter in PDF or Word
 */
exports.downloadBecLetter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = (req.query.format || 'pdf').toLowerCase();

    if (!['pdf', 'docx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Allowed formats: pdf, docx' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const letterData = await getMergedLetterData(id);
    if (!letterData) {
      return res.status(404).json({ message: 'Tender not found' });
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
