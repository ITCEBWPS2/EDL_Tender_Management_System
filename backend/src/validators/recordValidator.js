// Validator for Tender records
const Joi = require('joi');
const {
  isPlCodeRequired,
  PL_CODE_REGEX,
  PL_CODE_HELP_TEXT,
  PL_CODE_ERROR_MESSAGE,
  normalizePlCode
} = require('../utils/plCodeRule');
const openingConfig = require('../config/openingSheetConfig');
const { normalizeTimeScheduleInput, normalizeIsoDate } = require('../config/timeScheduleConfig');

const ALLOWED_OPENING_SHEET_TYPES = Array.from(
  new Set([
    '',
    ...(openingConfig.ALL_SELECTABLE_SHEET_TYPES || []),
    ...(openingConfig.ALL_SHEET_TYPES || []),
    ...Object.keys(openingConfig.LEGACY_SHEET_TYPE_ALIASES || {}),
    ...Object.keys(openingConfig.SLUG_TO_SHEET_TYPE || {}),
    ...Object.keys(openingConfig.CATEGORY_NAME_TO_SHEET_TYPE || {})
  ])
);

const openingSheetTypeValidator = Joi.string()
  .allow('', null)
  .custom((value, helpers) => {
    if (value === undefined || value === null || String(value).trim() === '') return '';
    if (openingConfig.getRegistryEntry(value) || openingConfig.TEMPLATES[value]) {
      return value;
    }
    return helpers.error('any.only', { valids: ALLOWED_OPENING_SHEET_TYPES.filter(Boolean) });
  });

// PL Code format: one letter (A-Z) followed by 5 digits (e.g. A02122)
const plCodeRegex = PL_CODE_REGEX;
const clerk1TenderRegex = /^WPSII\/[TQ]\/\d{4}\/\d+$/i;

// Helper to parse dates that may be empty/null
function parseDateValue(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Validate PL Code according to business rules:
 * - Format check applies ONLY when a value is given (must be one letter + 5 digits).
 * - Required check applies only when category requires it (Materials, Goods, Stores, etc.).
 * - For other categories, PL Code is optional (can be empty / null / omitted).
 */
function validatePlCode(pl, category, isCreate, isClerk1) {
  const plStr = pl !== undefined && pl !== null ? normalizePlCode(pl) : '';

  // Format check applies ONLY when a non-empty value is provided
  if (plStr !== '') {
    if (!plCodeRegex.test(plStr)) {
      return PL_CODE_ERROR_MESSAGE;
    }
  }

  // Required check when category mandates it
  if (category && isPlCodeRequired(category)) {
    if (!plStr) {
      const catLabel = String(category).trim();
      return `PL Code is required for ${catLabel} tenders`;
    }
  }

  // Section 4: BEC Committee validation (enforced on submit to Clerk 2, NEVER blocking drafts)
  const targetStage = body.workflowStage || body.workflow_stage;
  if (!isDraft && targetStage === 'clerk2_pending') {
    const chName = String(body.bec?.chairman?.name || body.tecChairman || body.tec_chairman || '').trim();
    const m1Name = String(body.bec?.member1?.name || body.tecMember1 || body.tec_member1 || '').trim();
    const m2Name = String(body.bec?.member2?.name || body.tecMember2 || body.tec_member2 || '').trim();
    const missingBec = [];
    if (!chName) missingBec.push('Chairman');
    if (!m1Name) missingBec.push('Member 1');
    if (!m2Name) missingBec.push('Member 2');
    if (missingBec.length > 0) {
      return `Please complete Section 4: BEC Committee before submitting (missing: ${missingBec.join(', ')})`;
    }
  }

  return null;
}

function validateRecordBusinessRules(body, userRole, isCreate = false) {
  const rawPl = body.plCode !== undefined ? body.plCode : body.pl_code;
  const firstItemPl = Array.isArray(body.items) && body.items.length > 0 ? body.items[0]?.plCode : undefined;
  const pl = rawPl !== undefined && rawPl !== null && String(rawPl).trim() !== '' ? rawPl : firstItemPl;
  const tender = body.tenderNumber !== undefined ? body.tenderNumber : body.tender_number;
  const cleanRole = (userRole || '').toLowerCase().trim().replace(/\s+/g, '');
  const isClerk1 = cleanRole === 'clerk1';

  // Validate any non-empty item PL codes (both draft and submitted)
  if (Array.isArray(body.items)) {
    for (const item of body.items) {
      const rawItemPl = item?.plCode !== undefined ? item.plCode : item?.pl_code;
      if (rawItemPl !== undefined && rawItemPl !== null && String(rawItemPl).trim() !== '') {
        const normItemPl = normalizePlCode(rawItemPl);
        if (!plCodeRegex.test(normItemPl)) {
          return PL_CODE_ERROR_MESSAGE;
        }
      }
    }
  }

  // Check if draft mode requested
  const isDraft = body.isDraft === true || body.is_draft === true;

  // PL Code validation:
  // - If isDraft is true, only format is checked IF pl code is provided.
  // - Required check is skipped during draft.
  if (isDraft) {
    if (pl !== undefined && pl !== null && String(pl).trim() !== '') {
      const plStr = normalizePlCode(pl);
      if (!plCodeRegex.test(plStr)) {
        return PL_CODE_ERROR_MESSAGE;
      }
    }
  } else {
    const touchesPart1 = isCreate || isClerk1 || body._adminPartUpdate === 'part1' || body.category !== undefined;
    if (touchesPart1 || (pl !== undefined && pl !== null && String(pl).trim() !== '')) {
      const plError = validatePlCode(pl, body.category, isCreate, isClerk1);
      if (plError) return plError;
    }
  }

  // Clerk 1 specific validations
  if (isClerk1) {
    if (isDraft) {
      // In draft mode, tenderNumber is optional or can be partial.
      // If supplied and not a temporary DRAFT number, check format if user finished it or allow draft.
    } else {
      if (isCreate) {
        if (!tender || !clerk1TenderRegex.test(String(tender).trim())) {
          return 'Tender Number must follow the format WPSII/{T|Q}/{yyyy}/{xxxx}';
        }
        if (!body.category || String(body.category).trim() === '') {
          return 'Category is required';
        }
        if (!body.description || String(body.description).trim() === '') {
          return 'Description is required';
        }
      } else {
        if (tender && !clerk1TenderRegex.test(String(tender).trim())) {
          return 'Tender Number must follow the format WPSII/{T|Q}/{yyyy}/{xxxx}';
        }
      }
    }
  }

  // Date ordering validation (relaxed when saving a draft)
  if (!isDraft) {
    const bidStart = parseDateValue(body.bidStartDate || body.bid_start_date);
    const bidClosing = parseDateValue(body.bidClosingDate || body.bid_closing_date);
    const bidOpen = parseDateValue(body.bidOpenDate || body.bid_open_date);
    const fileSent = parseDateValue(body.fileSentToTecDate || body.file_sent_to_tec_date);

    // If bidClosing is present (e.g. from older records or admin), check against start and open
    if (bidStart && bidClosing && bidClosing < bidStart) {
      return 'Bid Closing Date must be on or after Bid Start Date';
    }
    if (bidClosing && bidOpen && bidOpen < bidClosing) {
      return 'Tender Open Date must be on or after Bid Closing Date';
    }
    // When bidClosingDate is omitted (Clerk 1), validate bidOpen against bidStart directly
    if (!bidClosing && bidStart && bidOpen && bidOpen < bidStart) {
      return 'Tender Open Date must be on or after Bid Start Date';
    }
    if (bidOpen && fileSent && fileSent < bidOpen) {
      return 'File Sent to BEC Date must be on or after Tender Open Date';
    }
  }

  // Section 3: Time Schedule validation (12-activity schedule & Validity Periods)
  const rawSchedule = body.timeSchedule !== undefined ? body.timeSchedule : body.time_schedule;
  if (rawSchedule && typeof rawSchedule === 'object' && !Array.isArray(rawSchedule)) {
    const normSched = normalizeTimeScheduleInput(rawSchedule);
    const byId = new Map((normSched.activities || []).map((a) => [a.id, a]));
    const a1Date = byId.get(1)?.date || null;
    const a5Date = byId.get(5)?.date || null;
    const a6Date = byId.get(6)?.date || null;

    const bvFrom = normalizeIsoDate(normSched.bidValidity?.from ?? body.bidValidityFrom ?? body.bid_validity_from);
    const bvTo = normalizeIsoDate(normSched.bidValidity?.to ?? body.bidValidityTo ?? body.bid_validity_to);
    const bsvFrom = normalizeIsoDate(normSched.bidSecurityValidity?.from ?? body.bidSecurityValidityFrom ?? body.bid_security_validity_from);
    const bsvTo = normalizeIsoDate(normSched.bidSecurityValidity?.to ?? body.bidSecurityValidityTo ?? body.bid_security_validity_to);

    if (!isDraft) {
      if (a1Date && a5Date && a5Date < a1Date) {
        return 'Publishing of Bid date cannot be earlier than Initiation of Bid date.';
      }
      if (a5Date && a6Date && a6Date <= a5Date) {
        return 'Closing of Bid date must be after Publishing of Bid date.';
      }
      if (bvFrom && bvTo && bvTo <= bvFrom) {
        return 'Bid Validity Period "To" date must be after "From" date.';
      }
      if (bsvFrom && bsvTo && bsvTo <= bsvFrom) {
        return 'Bid Security Validity Period "To" date must be after "From" date.';
      }
    }
  }

  // Section 4: BEC Committee validation (enforced on submit to Clerk 2, NEVER blocking drafts)
  const targetStage = body.workflowStage || body.workflow_stage;
  if (!isDraft && targetStage === 'clerk2_pending') {
    const chName = String(body.bec?.chairman?.name || body.tecChairman || body.tec_chairman || '').trim();
    const m1Name = String(body.bec?.member1?.name || body.tecMember1 || body.tec_member1 || '').trim();
    const m2Name = String(body.bec?.member2?.name || body.tecMember2 || body.tec_member2 || '').trim();
    const missingBec = [];
    if (!chName) missingBec.push('Chairman');
    if (!m1Name) missingBec.push('Member 1');
    if (!m2Name) missingBec.push('Member 2');
    if (missingBec.length > 0) {
      return `Please complete Section 4: BEC Committee before submitting (missing: ${missingBec.join(', ')})`;
    }
  }

  return null;
}

function validate(schema, isCreate = false) {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: false, allowUnknown: true });
    if (error) {
      const message = error.details.map(d => d.message).join(', ');
      return res.status(400).json({ message });
    }
    const businessError = validateRecordBusinessRules(req.body, req.user?.role, isCreate);
    if (businessError) {
      return res.status(400).json({ message: businessError });
    }
    next();
  };
}

const dateOrString = Joi.alternatives().try(Joi.date(), Joi.string().allow('', null));

const createRecordSchema = Joi.object({
  tenderNumber: Joi.string().trim().allow('', null),
  plCode: Joi.string().trim().allow('', null),
  pl_code: Joi.string().trim().allow('', null),
  relevantTo: Joi.string().allow('', null),
  category: Joi.string().allow('', null),
  description: Joi.string().allow('', null),
  other: Joi.string().allow('', null),
  bidStartDate: dateOrString,
  paperNoticeDate: dateOrString,
  paper_notice_date: dateOrString,
  bidOpenDate: dateOrString,
  bidClosingDate: dateOrString,
  approvedDate: dateOrString,
  fileSentToTecDate: dateOrString,
  fileSentToTecSecondTime: dateOrString,
  timeSchedule: Joi.object().unknown(true).allow(null),
  time_schedule: Joi.object().unknown(true).allow(null),
  bidValidityFrom: dateOrString,
  bid_validity_from: dateOrString,
  bidValidityTo: dateOrString,
  bid_validity_to: dateOrString,
  bidSecurityValidityFrom: dateOrString,
  bid_security_validity_from: dateOrString,
  bidSecurityValidityTo: dateOrString,
  bid_security_validity_to: dateOrString,
  openingSheetType: openingSheetTypeValidator,
  openingSheetRemarks: Joi.string().allow('', null),
  openingSheetData: Joi.object().unknown(true).allow(null),
  bidBondRequired: Joi.boolean().allow(null),
  bidBondAmount: Joi.alternatives().try(Joi.number(), Joi.string().allow('', null)),
  bidBondValidityDays: Joi.alternatives().try(Joi.number(), Joi.string().allow('', null)),
  bidBondExpiryDate: dateOrString,
  bidBondIssuer: Joi.string().allow('', null),
  bidBondRemarks: Joi.string().allow('', null),
  bidBonds: Joi.array().items(Joi.object().unknown(true)).allow(null),
  bidBondNumber: Joi.string().allow('', null),
  bidBondType: Joi.string().valid('bank', 'piv', 'cheque', '').allow('', null),
  bidBondBank: Joi.string().allow('', null),
  bidBondBranch: Joi.string().allow('', null),
  bidValidityPeriod: dateOrString,
  bidValidityDate: dateOrString,
  remark: Joi.string().allow('', null),
  status: Joi.string().allow('', null),
  tecCommitteeNumber: Joi.string().allow('', null),
  tecChairman: Joi.string().allow('', null),
  tecMember1: Joi.string().allow('', null),
  tecMember2: Joi.string().allow('', null),
  tecMember3: Joi.string().allow('', null),
  bec: Joi.object({
    chairman: Joi.object().unknown(true).allow(null),
    member1: Joi.object().unknown(true).allow(null),
    member2: Joi.object().unknown(true).allow(null),
    member3: Joi.object().unknown(true).allow(null)
  }).unknown(true).allow(null),
  awardedTo: Joi.string().allow('', null),
  awardedSupplier: Joi.any().allow(null, ''),
  awarded_supplier: Joi.any().allow(null, ''),
  serviceAgreementStartDate: dateOrString,
  serviceAgreementEndDate: dateOrString,
  agreementStartDate: dateOrString,
  agreementEndDate: dateOrString,
  bidderTenderType: Joi.string().valid('service_civil', 'material', '').allow('', null),
  bidder_tender_type: Joi.string().valid('service_civil', 'material', '').allow('', null),
  dateOfAward: dateOrString,
  date_of_award: dateOrString,
  awardedDate: dateOrString,
  deliveryPeriod: Joi.string().max(100).allow('', null),
  delivery_period: Joi.string().max(100).allow('', null),
  performanceBondNumber: Joi.string().allow('', null),
  performanceBondType: Joi.string().valid('bank', 'piv', 'cheque', '').allow('', null),
  performanceBondBank: Joi.string().allow('', null),
  performanceBondBranch: Joi.string().allow('', null),
  performanceBondExpiry: dateOrString,
  performanceBondExpiryDate: dateOrString,
  performanceBondRemark: Joi.string().allow('', null),
  finalRemark: Joi.string().allow('', null),
  final_remark: Joi.string().allow('', null),
  workflowStage: Joi.string().valid('clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed').allow('', null),
  workflow_stage: Joi.string().valid('clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed').allow('', null),
  _adminPartUpdate: Joi.string().allow('', null),
  delay: Joi.number().allow(null)
});

const updateRecordSchema = Joi.object({
  tenderNumber: Joi.string().trim().allow('', null),
  plCode: Joi.string().trim().allow('', null),
  pl_code: Joi.string().trim().allow('', null),
  relevantTo: Joi.string().allow('', null),
  category: Joi.string().allow('', null),
  description: Joi.string().allow('', null),
  other: Joi.string().allow('', null),
  bidStartDate: dateOrString,
  paperNoticeDate: dateOrString,
  paper_notice_date: dateOrString,
  bidOpenDate: dateOrString,
  bidClosingDate: dateOrString,
  approvedDate: dateOrString,
  fileSentToTecDate: dateOrString,
  fileSentToTecSecondTime: dateOrString,
  timeSchedule: Joi.object().unknown(true).allow(null),
  time_schedule: Joi.object().unknown(true).allow(null),
  bidValidityFrom: dateOrString,
  bid_validity_from: dateOrString,
  bidValidityTo: dateOrString,
  bid_validity_to: dateOrString,
  bidSecurityValidityFrom: dateOrString,
  bid_security_validity_from: dateOrString,
  bidSecurityValidityTo: dateOrString,
  bid_security_validity_to: dateOrString,
  openingSheetType: openingSheetTypeValidator,
  openingSheetRemarks: Joi.string().allow('', null),
  openingSheetData: Joi.object().unknown(true).allow(null),
  bidBondRequired: Joi.boolean().allow(null),
  bidBondAmount: Joi.alternatives().try(Joi.number(), Joi.string().allow('', null)),
  bidBondValidityDays: Joi.alternatives().try(Joi.number(), Joi.string().allow('', null)),
  bidBondExpiryDate: dateOrString,
  bidBondIssuer: Joi.string().allow('', null),
  bidBondRemarks: Joi.string().allow('', null),
  bidBonds: Joi.array().items(Joi.object().unknown(true)).allow(null),
  bidBondNumber: Joi.string().allow('', null),
  bidBondType: Joi.string().valid('bank', 'piv', 'cheque', '').allow('', null),
  bidBondBank: Joi.string().allow('', null),
  bidBondBranch: Joi.string().allow('', null),
  bidValidityPeriod: dateOrString,
  bidValidityDate: dateOrString,
  remark: Joi.string().allow('', null),
  status: Joi.string().allow('', null),
  tecCommitteeNumber: Joi.string().allow('', null),
  tecChairman: Joi.string().allow('', null),
  tecMember1: Joi.string().allow('', null),
  tecMember2: Joi.string().allow('', null),
  tecMember3: Joi.string().allow('', null),
  bec: Joi.object({
    chairman: Joi.object().unknown(true).allow(null),
    member1: Joi.object().unknown(true).allow(null),
    member2: Joi.object().unknown(true).allow(null),
    member3: Joi.object().unknown(true).allow(null)
  }).unknown(true).allow(null),
  awardedTo: Joi.string().allow('', null),
  awardedSupplier: Joi.any().allow(null, ''),
  awarded_supplier: Joi.any().allow(null, ''),
  serviceAgreementStartDate: dateOrString,
  serviceAgreementEndDate: dateOrString,
  agreementStartDate: dateOrString,
  agreementEndDate: dateOrString,
  bidderTenderType: Joi.string().valid('service_civil', 'material', '').allow('', null),
  bidder_tender_type: Joi.string().valid('service_civil', 'material', '').allow('', null),
  dateOfAward: dateOrString,
  date_of_award: dateOrString,
  awardedDate: dateOrString,
  deliveryPeriod: Joi.string().max(100).allow('', null),
  delivery_period: Joi.string().max(100).allow('', null),
  performanceBondNumber: Joi.string().allow('', null),
  performanceBondType: Joi.string().valid('bank', 'piv', 'cheque', '').allow('', null),
  performanceBondBank: Joi.string().allow('', null),
  performanceBondBranch: Joi.string().allow('', null),
  performanceBondExpiry: dateOrString,
  performanceBondExpiryDate: dateOrString,
  performanceBondRemark: Joi.string().allow('', null),
  finalRemark: Joi.string().allow('', null),
  final_remark: Joi.string().allow('', null),
  workflowStage: Joi.string().valid('clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed').allow('', null),
  workflow_stage: Joi.string().valid('clerk1_pending', 'clerk2_pending', 'clerk3_pending', 'completed').allow('', null),
  _adminPartUpdate: Joi.string().allow('', null),
  delay: Joi.number().allow(null)
});

exports.validateCreateRecord = validate(createRecordSchema, true);
exports.validateUpdateRecord = validate(updateRecordSchema, false);
exports.validatePlCode = validatePlCode;
exports.validateRecordBusinessRules = validateRecordBusinessRules;
