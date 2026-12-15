const path = require('path');
const fs = require('fs/promises');
const XLSX = require('xlsx');

const mongoose = require('mongoose');
const Record = require('../models/Record');
const RecordDocument = require('../models/RecordDocument');
const NotificationLog = require('../models/NotificationLog');

const AuditLog = require('../utils/auditLogger');
const { normalizeRole } = require('../config/roles');
const {
  handleRecordTransitions
} = require('../utils/recordNotificationTriggers');
const { getPartCompletion } = require('../utils/partCompletionHelper');
const { isPlCodeRequired } = require('../utils/plCodeRule');
const { sendBecCommitteeEmails } = require('../utils/becEmailService');
const Committee = require('../models/Committee');
const TenderOpeningSheet = require('../models/TenderOpeningSheet');
const Staff = require('../models/Staff');
const openingConfig = require('../config/openingSheetConfig');
const { normalizeBecSlot } = require('../utils/becMemberFormatter');
const {
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  deriveLegacyDatesFromSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');

async function lookupStaffDesignation(name) {
  if (!name || typeof name !== 'string') return '';
  const clean = name.trim();
  if (!clean) return '';
  const found = await Staff.findOne({
    name: { $regex: new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
  });
  return found?.designation || '';
}

async function syncLinkedOpeningSheet(record, user, explicitOpData = null) {
  const sheetType = record.opening_sheet_type
    ? openingConfig.normalizeSheetType(record.opening_sheet_type)
    : '';
  if (!sheetType || !openingConfig.hasOpeningSheetTemplate(sheetType)) return;

  try {
    let sheet = await TenderOpeningSheet.findOne({ tender_id: record._id });
    const tplConfig = openingConfig.TEMPLATES[sheetType] || openingConfig.TEMPLATES.building_rental;
    const opData = explicitOpData || record.opening_sheet_data || {};
    const inputBidders = Array.isArray(opData.bidders) ? opData.bidders : (Array.isArray(record.bidders) ? record.bidders : []);

    if (!sheet) {
      const committee = [];
      const tecList = [
        record.tec_chairman,
        record.tec_member1,
        record.tec_member2,
        record.tec_member3
      ].filter(Boolean);

      for (let i = 0; i < tecList.length; i++) {
        const name = tecList[i];
        const designation = await lookupStaffDesignation(name);
        committee.push({ name, designation, order: i + 1 });
      }

      const composedDesc = openingConfig.buildSheetDescription(record.description || '');
      sheet = new TenderOpeningSheet({
        tender_id: record._id,
        tender_number: record.tender_number || '',
        tender_description: composedDesc,
        sheet_description: composedDesc,
        sheet_type: sheetType,
        opening_date: record.bid_open_date || null,
        opening_time: tplConfig.defaultOpeningTime || openingConfig.defaultOpeningTime || '10.00 A.M.',
        table_columns: tplConfig.defaultColumns || openingConfig.defaultColumns,
        row_count: inputBidders.length > 0 ? inputBidders.length : (tplConfig.defaultRowCount || 3),
        committee: committee.length > 0 ? committee : (tplConfig.defaultCommittee || []),
        bidders: inputBidders,
        overridden_fields: [],
        last_synced_values: {
          tender_number: record.tender_number || '',
          tender_description: composedDesc,
          opening_date: record.bid_open_date || null,
          sheet_type: sheetType
        },
        updated_by: user?._id || null
      });
      await sheet.save();
    } else {
      const overridden = sheet.overridden_fields || [];

      if (record.tender_number && !record.tender_number.startsWith('DRAFT-')) {
        if (!sheet.tender_number || sheet.tender_number.startsWith('DRAFT-') || !overridden.includes('tender_number')) {
          sheet.tender_number = record.tender_number;
        }
      } else if (record.tender_number && !sheet.tender_number) {
        sheet.tender_number = record.tender_number;
      }

      const composedDesc = openingConfig.buildSheetDescription(record.description || '');
      const existingDesc = (sheet.sheet_description || sheet.tender_description || '').trim();
      const isOverridden = overridden.includes('tender_description') && existingDesc && !openingConfig.isLegacyTemplateDefaultDescription(existingDesc);
      if (!isOverridden) {
        sheet.tender_description = composedDesc;
        sheet.sheet_description = composedDesc;
      }

      if (sheet.sheet_type !== sheetType) {
        sheet.sheet_type = sheetType;
        if (!overridden.includes('table_columns')) {
          sheet.table_columns = tplConfig.defaultColumns || openingConfig.defaultColumns;
        }
      }

      if (!overridden.includes('opening_date') && record.bid_open_date) {
        sheet.opening_date = record.bid_open_date;
      }

      if (!overridden.includes('committee')) {
        const tecList = [
          record.tec_chairman,
          record.tec_member1,
          record.tec_member2,
          record.tec_member3
        ].filter(Boolean);

        if (tecList.length > 0 && (!sheet.committee || sheet.committee.length === 0 || sheet.committee.every(m => !m.name))) {
          const committee = [];
          for (let i = 0; i < tecList.length; i++) {
            const name = tecList[i];
            const designation = await lookupStaffDesignation(name);
            committee.push({ name, designation, order: i + 1 });
          }
          sheet.committee = committee;
        }
      }

      if (explicitOpData && Array.isArray(explicitOpData.bidders) && explicitOpData.bidders.length > 0) {
        sheet.bidders = explicitOpData.bidders;
        sheet.row_count = explicitOpData.bidders.length;
      }

      sheet.last_synced_values = {
        tender_number: record.tender_number || '',
        tender_description: record.description || '',
        opening_date: record.bid_open_date || null,
        sheet_type: sheetType
      };
      sheet.updated_by = user?._id || null;

      await sheet.save();
    }
  } catch (sheetSyncErr) {
    console.error('[OpeningSheet Sync Error]:', sheetSyncErr.message);
  }
}

const UPLOAD_ROOT = path.join(
  __dirname,
  '../../uploads/tender-documents'
);

/* =========================================================
   FORMAT RECORD DOCUMENT
========================================================= */

const formatRecordDocument = (doc) => {
  if (!doc) return null;

  const id = doc._id
    ? doc._id.toString()
    : String(doc.id);

  return {
    _id: id,
    id,

    filename: doc.file_name || '',
    originalName: doc.file_name || '',
    filePath: doc.file_path || '',
    mimeType: doc.mime_type || '',
    size: Number(doc.file_size || 0),

    uploadedBy: '',
    uploadedByName: 'Staff Member',
    uploadedByEmail: '',

    uploadedAt: doc.uploaded_at
  };
};

/* =========================================================
   FORMAT DATE
========================================================= */

const formatDate = (value) => {
  if (!value) return null;

  if (value instanceof Date) {
    return value
      .toISOString()
      .slice(0, 10);
  }

  const date = new Date(value);

  if (!Number.isNaN(date.getTime())) {
    return date
      .toISOString()
      .slice(0, 10);
  }

  return value;
};

/* =========================================================
   FORMAT RECORD
========================================================= */

const formatRecord = (
  row,
  documents = []
) => {
  if (!row) return null;

  const id = row._id
    ? row._id.toString()
    : String(row.id);

  return {
    _id: id,
    id,

    tenderNumber:
      row.tender_number || '',

    tenderType:
      row.tender_type || '',

    tenderYear:
      row.tender_year || '',

    tenderSeq:
      row.tender_seq || '',

    plCode:
      row.pl_code || (Array.isArray(row.items) && row.items[0]?.plCode) || '',

    items:
      Array.isArray(row.items) && row.items.length > 0
        ? row.items.map(it => ({
            plCode: it.plCode || '',
            description: it.description || '',
            quantity: it.quantity !== undefined && it.quantity !== null ? Number(it.quantity) : null,
            unit: it.unit || '',
            unitPrice: it.unitPrice !== undefined && it.unitPrice !== null ? Number(it.unitPrice) : null
          }))
        : (row.pl_code
            ? [{ plCode: row.pl_code, description: row.description || '', quantity: null, unit: '', unitPrice: null }]
            : []),

    relevantTo:
      row.relevant_to || '',

    category:
      row.category || '',

    description:
      row.description || '',

    other:
      row.other || '',

    bidStartDate:
      formatDate(
        row.bid_start_date
      ),

    paperNoticeDate:
      formatDate(
        row.paper_notice_date || row.bid_start_date
      ),

    bidOpenDate:
      formatDate(
        row.bid_open_date
      ),

    bidClosingDate:
      formatDate(
        row.bid_closing_date
      ),

    approvedDate:
      formatDate(
        row.approved_date
      ),

    fileSentToTecDate:
      formatDate(
        row.file_sent_to_tec_date
      ),

    fileSentToTecSecondTime:
      formatDate(
        row.file_sent_to_tec_second_time
      ),

    timeSchedule: normalizeTimeScheduleInput(row.time_schedule, {
      bidStartDate: row.bid_start_date,
      paperNoticeDate: row.paper_notice_date,
      bidOpenDate: row.bid_open_date,
      bidClosingDate: row.bid_closing_date,
      fileSentToTecDate: row.file_sent_to_tec_date,
      bidValidityFrom: row.bid_validity_from,
      bidValidityTo: row.bid_validity_to,
      bidSecurityValidityFrom: row.bid_security_validity_from,
      bidSecurityValidityTo: row.bid_security_validity_to
    }),

    bidValidityFrom: formatDate(row.bid_validity_from),
    bidValidityTo: formatDate(row.bid_validity_to),
    bidSecurityValidityFrom: formatDate(row.bid_security_validity_from),
    bidSecurityValidityTo: formatDate(row.bid_security_validity_to),

    openingSheetCategoryId:
      row.opening_sheet_category_id || '',

    openingSheetType:
      row.opening_sheet_type ? openingConfig.normalizeSheetType(row.opening_sheet_type) : '',

    openingSheetTypeSource:
      row.opening_sheet_type_source ||
      (row.opening_sheet_overridden === true ? 'manual' : (row.opening_sheet_type ? 'auto' : '')),

    openingSheetRemarks:
      row.opening_sheet_remarks || '',

    openingSheetOverridden:
      row.opening_sheet_overridden === true,

    openingSheetData:
      row.opening_sheet_data || null,

    bidders:
      Array.isArray(row.opening_sheet_data?.bidders)
        ? row.opening_sheet_data.bidders
        : Array.isArray(row.bidders)
        ? row.bidders
        : [],

    bidBonds:
      Array.isArray(row.bid_bonds) ? row.bid_bonds : [],

    bidBondRequired:
      row.bid_bond_required === true,

    bidBondAmount:
      row.bid_bond_amount !== null && row.bid_bond_amount !== undefined ? String(row.bid_bond_amount) : '',

    bidBondValidityDays:
      row.bid_bond_validity_days !== null && row.bid_bond_validity_days !== undefined ? String(row.bid_bond_validity_days) : '',

    bidBondExpiryDate:
      formatDate(
        row.bid_bond_expiry_date
      ),

    bidBondIssuer:
      row.bid_bond_issuer || '',

    bidBondRemarks:
      row.bid_bond_remarks || '',

    bidBondNumber:
      row.bid_bond_number || '',

    bidBondType:
      row.bid_bond_type || '',

    bidBondBank:
      row.bid_bond_bank || '',

    bidBondBranch:
      row.bid_bond_branch || '',

    bidValidityPeriod:
      formatDate(
        row.bid_validity_period
      ),

    bidBondVerificationStatus:
      row.bid_bond_verification_status || 'pending',

    bidBondVerifiedBy:
      row.bid_bond_verified_by || '',

    bidBondVerifiedAt:
      formatDate(
        row.bid_bond_verified_at
      ),

    bidBondVerificationNote:
      row.bid_bond_verification_note || '',

    remark:
      row.remark || '',

    status:
      row.status ||
      'Under Evaluation',

    tecCommitteeNumber:
      row.tec_committee_number || '',

    tecChairman:
      row.tec_chairman || '',

    tecMember1:
      row.tec_member1 || '',

    tecMember2:
      row.tec_member2 || '',

    tecMember3:
      row.tec_member3 || '',

    bec: {
      chairman: {
        staffId: row.bec?.chairman?.staffId || '',
        name: row.bec?.chairman?.name || row.tec_chairman || '',
        designation: row.bec?.chairman?.designation || '',
        unit: row.bec?.chairman?.unit || '',
        email: row.bec?.chairman?.email || ''
      },
      member1: {
        staffId: row.bec?.member1?.staffId || '',
        name: row.bec?.member1?.name || row.tec_member1 || '',
        designation: row.bec?.member1?.designation || '',
        unit: row.bec?.member1?.unit || '',
        email: row.bec?.member1?.email || ''
      },
      member2: {
        staffId: row.bec?.member2?.staffId || '',
        name: row.bec?.member2?.name || row.tec_member2 || '',
        designation: row.bec?.member2?.designation || '',
        unit: row.bec?.member2?.unit || '',
        email: row.bec?.member2?.email || ''
      },
      member3: {
        staffId: row.bec?.member3?.staffId || '',
        name: row.bec?.member3?.name || row.tec_member3 || '',
        designation: row.bec?.member3?.designation || '',
        unit: row.bec?.member3?.unit || '',
        email: row.bec?.member3?.email || ''
      }
    },

    awardedTo:
      row.awarded_to || '',

    awardedSupplier:
      row.awarded_supplier
        ? (typeof row.awarded_supplier === 'object' && row.awarded_supplier._id
            ? {
                id: row.awarded_supplier._id.toString(),
                _id: row.awarded_supplier._id.toString(),
                name: row.awarded_supplier.name || '',
                address: row.awarded_supplier.address || '',
                contact: row.awarded_supplier.contact || '',
                email: row.awarded_supplier.email || '',
                registrationNo: row.awarded_supplier.registrationNo || ''
              }
            : row.awarded_supplier.toString())
        : null,

    ppcItemNumber:
      row.ppc_item_number || '',

    ppcDate:
      formatDate(
        row.ppc_date
      ),

    serviceAgreementStartDate:
      formatDate(
        row.service_agreement_start_date
      ),

    serviceAgreementEndDate:
      formatDate(
        row.service_agreement_end_date
      ),

    bidderTenderType:
      row.bidder_tender_type || '',

    dateOfAward:
      formatDate(
        row.date_of_award
      ),

    deliveryPeriod:
      row.delivery_period || '',

    performanceBondNumber:
      row.performance_bond_number || '',

    performanceBondType:
      row.performance_bond_type || '',

    performanceBondBank:
      row.performance_bond_bank || '',

    performanceBondBranch:
      row.performance_bond_branch || '',

    performanceBondExpiry:
      formatDate(
        row.performance_bond_expiry
      ),

    performanceBondExpiryDate:
      formatDate(
        row.performance_bond_expiry
      ),

    performanceBondRemark:
      row.performance_bond_remark || '',

    finalRemark:
      row.final_remark || '',

    delay:
      row.delay !== null &&
      row.delay !== undefined
        ? Number(row.delay)
        : 0,

    workflowStage:
      row.workflow_stage || 'clerk1_pending',

    isDraft:
      row.is_draft === true,

    workflowHistory:
      Array.isArray(row.workflow_history)
        ? row.workflow_history.map(h => ({
            id: h._id ? h._id.toString() : undefined,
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

    documents:
      documents.map(
        formatRecordDocument
      ),

    completion:
      getPartCompletion(row),

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at
  };
};

/* =========================================================
   MAP FRONTEND INPUT -> DATABASE
========================================================= */

const mapRecordInput = (body) => {
  const result = {};

  if (
    body.tenderNumber !== undefined
  ) {
    result.tender_number =
      body.tenderNumber;
  } else if (
    body.tender_number !== undefined
  ) {
    result.tender_number =
      body.tender_number;
  }

  if (body.tenderType !== undefined) {
    result.tender_type = body.tenderType;
  } else if (body.tender_type !== undefined) {
    result.tender_type = body.tender_type;
  }

  if (body.tenderYear !== undefined) {
    result.tender_year = String(body.tenderYear).trim();
  } else if (body.tender_year !== undefined) {
    result.tender_year = String(body.tender_year).trim();
  }

  if (body.tenderSeq !== undefined) {
    result.tender_seq = String(body.tenderSeq).trim();
  } else if (body.tender_seq !== undefined) {
    result.tender_seq = String(body.tender_seq).trim();
  }

  if (
    body.plCode !== undefined
  ) {
    result.pl_code =
      body.plCode ? String(body.plCode).trim().toUpperCase() : '';
  } else if (
    body.pl_code !== undefined
  ) {
    result.pl_code =
      body.pl_code ? String(body.pl_code).trim().toUpperCase() : '';
  }

  if (Array.isArray(body.items)) {
    const cleanedItems = body.items
      .map(it => {
        const rawUnitPrice =
          it?.unitPrice !== '' && it?.unitPrice !== null && it?.unitPrice !== undefined
            ? String(it.unitPrice).replace(/,/g, '').trim()
            : '';
        const parsedUnitPrice = rawUnitPrice !== '' && Number.isFinite(Number(rawUnitPrice))
          ? Number(rawUnitPrice)
          : null;
        return {
          plCode: it?.plCode ? String(it.plCode).trim().toUpperCase().replace(/\s/g, '') : '',
          description: it?.description ? String(it.description).trim() : '',
          quantity: it?.quantity !== '' && it?.quantity !== null && it?.quantity !== undefined && Number.isFinite(Number(it.quantity))
            ? Number(it.quantity)
            : null,
          unit: it?.unit ? String(it.unit).trim() : '',
          unitPrice: parsedUnitPrice
        };
      })
      .filter(it => it.plCode || it.description || it.quantity !== null || it.unit || it.unitPrice !== null);
    result.items = cleanedItems;
    if (cleanedItems.length > 0 && cleanedItems[0].plCode) {
      result.pl_code = cleanedItems[0].plCode;
    }
  }

  if (
    body.relevantTo !== undefined
  ) {
    result.relevant_to =
      body.relevantTo;
  }

  if (
    body.category !== undefined
  ) {
    result.category =
      body.category;
  }

  if (
    body.description !== undefined
  ) {
    result.description =
      body.description;
  }

  if (
    body.other !== undefined
  ) {
    result.other =
      body.other;
  }

  if (
    body.bidStartDate !== undefined
  ) {
    result.bid_start_date =
      body.bidStartDate
        ? String(
            body.bidStartDate
          ).slice(0, 10)
        : null;
  }

  if (
    body.paperNoticeDate !== undefined || body.paper_notice_date !== undefined
  ) {
    const val = body.paperNoticeDate !== undefined ? body.paperNoticeDate : body.paper_notice_date;
    result.paper_notice_date =
      val ? String(val).slice(0, 10) : null;
  }

  if (
    body.bidOpenDate !== undefined
  ) {
    result.bid_open_date =
      body.bidOpenDate
        ? String(
            body.bidOpenDate
          ).slice(0, 10)
        : null;
  }

  if (
    body.bidClosingDate !== undefined
  ) {
    result.bid_closing_date =
      body.bidClosingDate
        ? String(
            body.bidClosingDate
          ).slice(0, 10)
        : null;
  }

  if (
    body.approvedDate !== undefined
  ) {
    result.approved_date =
      body.approvedDate
        ? String(
            body.approvedDate
          ).slice(0, 10)
        : null;
  }

  if (
    body.fileSentToTecDate !==
    undefined
  ) {
    result.file_sent_to_tec_date =
      body.fileSentToTecDate
        ? String(
            body.fileSentToTecDate
          ).slice(0, 10)
        : null;
  }

  if (
    body.fileSentToTecSecondTime !==
    undefined
  ) {
    result.file_sent_to_tec_second_time =
      body.fileSentToTecSecondTime
        ? String(
            body.fileSentToTecSecondTime
          ).slice(0, 10)
        : null;
  }

  const rawSchedule = body.timeSchedule !== undefined ? body.timeSchedule : body.time_schedule;
  if (rawSchedule !== undefined && rawSchedule !== null) {
    if (typeof rawSchedule !== 'object' || Array.isArray(rawSchedule)) {
      const err = new Error('timeSchedule must be an object with activities or steps.');
      err.statusCode = 400;
      throw err;
    }
    const rawRows = Array.isArray(rawSchedule.activities) && rawSchedule.activities.length > 0
      ? rawSchedule.activities
      : (Array.isArray(rawSchedule.steps) ? rawSchedule.steps : []);
    if (rawRows.length > 20) {
      const err = new Error('timeSchedule rows cannot exceed 20 entries.');
      err.statusCode = 400;
      throw err;
    }

    for (let idx = 0; idx < rawRows.length; idx += 1) {
      const row = rawRows[idx] || {};
      const rawDur = row.weeks !== undefined ? row.weeks : row.duration;
      const dur = rawDur === '' || rawDur === null || rawDur === undefined ? 0 : Number(rawDur);
      if (!Number.isFinite(dur) || dur < 0 || dur > 52) {
        const err = new Error(`Activity ${idx + 1}: duration must be an integer between 0 and 52.`);
        err.statusCode = 400;
        throw err;
      }
      const rawExpected = row.date !== undefined ? row.date : row.expectedDate;
      if (rawExpected && !normalizeIsoDate(rawExpected)) {
        const err = new Error(`Activity ${idx + 1}: invalid expected completion date.`);
        err.statusCode = 400;
        throw err;
      }
      if (row.actualDate && !normalizeIsoDate(row.actualDate)) {
        const err = new Error(`Activity ${idx + 1}: invalid actual completed date.`);
        err.statusCode = 400;
        throw err;
      }
    }

    const normalized = normalizeTimeScheduleInput(rawSchedule);
    const recalculated = recalculateTimeSchedule(normalized);
    result.time_schedule = recalculated;

    // Auto-populate legacy date fields from the schedule so Opening Sheet, BEC Letter, Bid Bond, Records, and Dashboards stay in sync
    const derived = deriveLegacyDatesFromSchedule(recalculated);
    result.bid_start_date = derived.bidStartDate;
    result.paper_notice_date = derived.paperNoticeDate;
    result.bid_closing_date = derived.bidClosingDate;
    result.bid_open_date = derived.bidOpenDate;
    result.file_sent_to_tec_date = derived.fileSentToTecDate;

    result.bid_validity_from = recalculated.bidValidity?.from || null;
    result.bid_validity_to = recalculated.bidValidity?.to || null;
    result.bid_security_validity_from = recalculated.bidSecurityValidity?.from || null;
    result.bid_security_validity_to = recalculated.bidSecurityValidity?.to || null;
  }

  const mapOptDate = (camelVal, snakeVal, fieldLabel) => {
    const val = camelVal !== undefined ? camelVal : snakeVal;
    if (val === undefined) return undefined;
    if (val === null || String(val).trim() === '') return null;
    const norm = normalizeIsoDate(val);
    if (!norm) {
      const err = new Error(`Invalid date for ${fieldLabel}.`);
      err.statusCode = 400;
      throw err;
    }
    return norm;
  };

  const bvf = mapOptDate(body.bidValidityFrom, body.bid_validity_from, 'bidValidityFrom');
  if (bvf !== undefined) result.bid_validity_from = bvf;

  const bvt = mapOptDate(body.bidValidityTo, body.bid_validity_to, 'bidValidityTo');
  if (bvt !== undefined) result.bid_validity_to = bvt;

  const bsvf = mapOptDate(body.bidSecurityValidityFrom, body.bid_security_validity_from, 'bidSecurityValidityFrom');
  if (bsvf !== undefined) result.bid_security_validity_from = bsvf;

  const bsvt = mapOptDate(body.bidSecurityValidityTo, body.bid_security_validity_to, 'bidSecurityValidityTo');
  if (bsvt !== undefined) result.bid_security_validity_to = bsvt;

  if (
    body.openingSheetCategoryId !== undefined ||
    body.opening_sheet_category_id !== undefined
  ) {
    result.opening_sheet_category_id = String(
      body.openingSheetCategoryId ?? body.opening_sheet_category_id ?? ''
    ).trim();
  }

  if (
    body.openingSheetType !== undefined ||
    body.opening_sheet_type !== undefined
  ) {
    const rawSheetType = body.openingSheetType !== undefined ? body.openingSheetType : body.opening_sheet_type;
    result.opening_sheet_type = rawSheetType
      ? openingConfig.normalizeSheetType(rawSheetType)
      : '';
  }

  if (
    body.openingSheetTypeSource !== undefined ||
    body.opening_sheet_type_source !== undefined
  ) {
    const srcVal = body.openingSheetTypeSource ?? body.opening_sheet_type_source;
    if (srcVal === 'auto' || srcVal === 'manual' || srcVal === '') {
      result.opening_sheet_type_source = srcVal;
      if (body.openingSheetOverridden === undefined && body.opening_sheet_overridden === undefined) {
        result.opening_sheet_overridden = srcVal === 'manual';
      }
    }
  }

  if (
    body.openingSheetRemarks !== undefined
  ) {
    result.opening_sheet_remarks =
      body.openingSheetRemarks || '';
  }

  if (body.openingSheetOverridden !== undefined) {
    result.opening_sheet_overridden = Boolean(body.openingSheetOverridden);
  } else if (body.opening_sheet_overridden !== undefined) {
    result.opening_sheet_overridden = Boolean(body.opening_sheet_overridden);
  }

  if (body.openingSheetData !== undefined) {
    result.opening_sheet_data = body.openingSheetData;
  } else if (body.opening_sheet_data !== undefined) {
    result.opening_sheet_data = body.opening_sheet_data;
  }

  if (body.bidBonds !== undefined) {
    const list = Array.isArray(body.bidBonds) ? body.bidBonds : [];
    result.bid_bonds = list;
    // Auto-sync primary legacy scalar fields from first bid bond if available
    if (list.length > 0) {
      const primary = list[0];
      if (primary.bidBondNumber !== undefined && result.bid_bond_number === undefined) {
        result.bid_bond_number = primary.bidBondNumber || '';
      }
      if (primary.bondType !== undefined && result.bid_bond_type === undefined) {
        result.bid_bond_type = primary.bondType || '';
      }
      if (primary.bank !== undefined && result.bid_bond_bank === undefined) {
        result.bid_bond_bank = primary.bondType === 'piv' ? '' : (primary.bank || '');
      }
      if (primary.branch !== undefined && result.bid_bond_branch === undefined) {
        result.bid_bond_branch = primary.branch || '';
      }
      if (primary.expiryDate !== undefined && result.bid_validity_period === undefined) {
        result.bid_validity_period = primary.expiryDate ? String(primary.expiryDate).slice(0, 10) : null;
      }
      if (primary.verification?.status && result.bid_bond_verification_status === undefined) {
        result.bid_bond_verification_status = primary.verification.status;
        result.bid_bond_verified_by = primary.verification.verifiedBy || '';
        result.bid_bond_verified_at = primary.verification.verifiedAt || null;
        result.bid_bond_verification_note = primary.verification.remark || '';
      }
    }
  } else if (body.bid_bonds !== undefined) {
    const list = Array.isArray(body.bid_bonds) ? body.bid_bonds : [];
    result.bid_bonds = list;
    if (list.length > 0) {
      const primary = list[0];
      if (primary.bidBondNumber !== undefined && result.bid_bond_number === undefined) {
        result.bid_bond_number = primary.bidBondNumber || '';
      }
      if (primary.bondType !== undefined && result.bid_bond_type === undefined) {
        result.bid_bond_type = primary.bondType || '';
      }
      if (primary.bank !== undefined && result.bid_bond_bank === undefined) {
        result.bid_bond_bank = primary.bondType === 'piv' ? '' : (primary.bank || '');
      }
      if (primary.branch !== undefined && result.bid_bond_branch === undefined) {
        result.bid_bond_branch = primary.branch || '';
      }
      if (primary.expiryDate !== undefined && result.bid_validity_period === undefined) {
        result.bid_validity_period = primary.expiryDate ? String(primary.expiryDate).slice(0, 10) : null;
      }
    }
  }

  if (
    body.bidBondRequired !== undefined
  ) {
    result.bid_bond_required =
      body.bidBondRequired === true || body.bidBondRequired === 'true';
  }

  if (
    body.bidBondAmount !== undefined
  ) {
    result.bid_bond_amount =
      body.bidBondAmount !== '' && body.bidBondAmount !== null
        ? Number(String(body.bidBondAmount).replace(/,/g, ''))
        : null;
  }

  if (
    body.bidBondValidityDays !== undefined
  ) {
    result.bid_bond_validity_days =
      body.bidBondValidityDays !== '' && body.bidBondValidityDays !== null
        ? Number(body.bidBondValidityDays)
        : null;
  }

  if (
    body.bidBondExpiryDate !== undefined
  ) {
    result.bid_bond_expiry_date =
      body.bidBondExpiryDate
        ? String(body.bidBondExpiryDate).slice(0, 10)
        : null;
  }

  if (
    body.bidBondIssuer !== undefined
  ) {
    result.bid_bond_issuer =
      body.bidBondIssuer || '';
  }

  if (
    body.bidBondRemarks !== undefined
  ) {
    result.bid_bond_remarks =
      body.bidBondRemarks || '';
  }

  if (
    body.bidBondNumber !== undefined
  ) {
    result.bid_bond_number =
      body.bidBondNumber;
  }

  if (
    body.bidBondType !== undefined
  ) {
    result.bid_bond_type =
      body.bidBondType || '';
    if (result.bid_bond_type === 'piv') {
      result.bid_bond_bank = '';
    }
  }

  if (
    body.bidBondBank !== undefined
  ) {
    result.bid_bond_bank =
      result.bid_bond_type === 'piv' ? '' : body.bidBondBank;
  }

  if (
    body.bidBondBranch !== undefined
  ) {
    result.bid_bond_branch =
      body.bidBondBranch;
  }

  if (
    body.bidValidityPeriod !==
    undefined ||
    body.bidValidityDate !==
    undefined
  ) {
    const val = body.bidValidityPeriod !== undefined ? body.bidValidityPeriod : body.bidValidityDate;
    result.bid_validity_period =
      val
        ? String(
            val
          ).slice(0, 10)
        : null;
  }

  if (
    body.remark !== undefined
  ) {
    result.remark =
      body.remark;
    result.clerk3_remark =
      body.remark;
  }

  if (
    body.status !== undefined
  ) {
    result.status =
      body.status;
    result.clerk3_status =
      body.status;
  }

  if (
    body.tecCommitteeNumber !==
    undefined
  ) {
    result.tec_committee_number =
      body.tecCommitteeNumber;
  }

  if (
    body.tecChairman !== undefined
  ) {
    result.tec_chairman =
      body.tecChairman;
  }

  if (
    body.tecMember1 !== undefined
  ) {
    result.tec_member1 =
      body.tecMember1;
  }

  if (
    body.tecMember2 !== undefined
  ) {
    result.tec_member2 =
      body.tecMember2;
  }

  if (
    body.tecMember3 !== undefined
  ) {
    result.tec_member3 =
      body.tecMember3;
  }

  if (body.bec && typeof body.bec === 'object') {
    const ch = normalizeBecSlot(body.bec.chairman);
    const m1 = normalizeBecSlot(body.bec.member1);
    const m2 = normalizeBecSlot(body.bec.member2);
    const m3 = normalizeBecSlot(body.bec.member3);
    result.bec = {
      chairman: ch,
      member1: m1,
      member2: m2,
      member3: m3
    };
    if (body.tecChairman === undefined) result.tec_chairman = ch.name;
    if (body.tecMember1 === undefined) result.tec_member1 = m1.name;
    if (body.tecMember2 === undefined) result.tec_member2 = m2.name;
    if (body.tecMember3 === undefined) result.tec_member3 = m3.name;
  }

  if (
    body.awardedTo !== undefined
  ) {
    result.awarded_to =
      body.awardedTo;
  }

  if (body.awardedSupplier !== undefined) {
    result.awarded_supplier = body.awardedSupplier || null;
  } else if (body.awarded_supplier !== undefined) {
    result.awarded_supplier = body.awarded_supplier || null;
  }

  if (body.ppcItemNumber !== undefined) {
    result.ppc_item_number = String(body.ppcItemNumber).trim();
  } else if (body.ppc_item_number !== undefined) {
    result.ppc_item_number = String(body.ppc_item_number).trim();
  }

  if (body.ppcDate !== undefined) {
    result.ppc_date = body.ppcDate ? String(body.ppcDate).slice(0, 10) : null;
  } else if (body.ppc_date !== undefined) {
    result.ppc_date = body.ppc_date ? String(body.ppc_date).slice(0, 10) : null;
  }

  if (
    body.serviceAgreementStartDate !==
    undefined
  ) {
    result.service_agreement_start_date =
      body.serviceAgreementStartDate
        ? String(
            body.serviceAgreementStartDate
          ).slice(0, 10)
        : null;
  } else if (body.agreementStartDate !== undefined) {
    result.service_agreement_start_date =
      body.agreementStartDate
        ? String(body.agreementStartDate).slice(0, 10)
        : null;
  }

  if (
    body.serviceAgreementEndDate !==
    undefined
  ) {
    result.service_agreement_end_date =
      body.serviceAgreementEndDate
        ? String(
            body.serviceAgreementEndDate
          ).slice(0, 10)
        : null;
  } else if (body.agreementEndDate !== undefined) {
    result.service_agreement_end_date =
      body.agreementEndDate
        ? String(body.agreementEndDate).slice(0, 10)
        : null;
  }

  if (body.bidderTenderType !== undefined) {
    const bType = String(body.bidderTenderType).trim().toLowerCase();
    result.bidder_tender_type = bType === 'material' ? 'material' : bType === 'service_civil' ? 'service_civil' : '';
  } else if (body.bidder_tender_type !== undefined) {
    const bType = String(body.bidder_tender_type).trim().toLowerCase();
    result.bidder_tender_type = bType === 'material' ? 'material' : bType === 'service_civil' ? 'service_civil' : '';
  }

  if (body.dateOfAward !== undefined) {
    result.date_of_award = body.dateOfAward ? String(body.dateOfAward).slice(0, 10) : null;
  } else if (body.date_of_award !== undefined) {
    result.date_of_award = body.date_of_award ? String(body.date_of_award).slice(0, 10) : null;
  } else if (body.awardedDate !== undefined) {
    result.date_of_award = body.awardedDate ? String(body.awardedDate).slice(0, 10) : null;
  }

  if (body.deliveryPeriod !== undefined) {
    result.delivery_period = String(body.deliveryPeriod).trim();
  } else if (body.delivery_period !== undefined) {
    result.delivery_period = String(body.delivery_period).trim();
  }

  if (
    body.performanceBondNumber !==
    undefined
  ) {
    result.performance_bond_number =
      body.performanceBondNumber;
  }

  if (
    body.performanceBondType !==
    undefined
  ) {
    result.performance_bond_type =
      body.performanceBondType || '';
    if (result.performance_bond_type === 'piv') {
      result.performance_bond_bank = '';
      result.performance_bond_branch = '';
    }
  }

  if (
    body.performanceBondBank !==
    undefined
  ) {
    result.performance_bond_bank =
      result.performance_bond_type === 'piv' ? '' : body.performanceBondBank;
  }

  if (
    body.performanceBondBranch !==
    undefined
  ) {
    result.performance_bond_branch =
      body.performanceBondBranch ? String(body.performanceBondBranch).trim() : '';
  }

  if (
    body.performanceBondExpiry !==
    undefined
  ) {
    result.performance_bond_expiry =
      body.performanceBondExpiry
        ? new Date(body.performanceBondExpiry)
        : null;
  } else if (
    body.performanceBondExpiryDate !==
    undefined
  ) {
    result.performance_bond_expiry =
      body.performanceBondExpiryDate
        ? new Date(body.performanceBondExpiryDate)
        : null;
  }

  if (
    body.performanceBondRemark !==
    undefined
  ) {
    result.performance_bond_remark =
      body.performanceBondRemark;
  }

  if (body.finalRemark !== undefined) {
    result.final_remark = body.finalRemark;
    result.clerk3_final_remark = body.finalRemark;
  } else if (body.final_remark !== undefined) {
    result.final_remark = body.final_remark;
    result.clerk3_final_remark = body.final_remark;
  }

  if (body.workflowStage !== undefined) {
    result.workflow_stage = body.workflowStage;
  } else if (body.workflow_stage !== undefined) {
    result.workflow_stage = body.workflow_stage;
  }

  if (body.isDraft !== undefined) {
    result.is_draft = Boolean(body.isDraft);
  } else if (body.is_draft !== undefined) {
    result.is_draft = Boolean(body.is_draft);
  }

  if (
    body.delay !== undefined &&
    body.delay !== null
  ) {
    result.delay =
      Number(body.delay);
  }

  return result;
};

/* =========================================================
   LIST RECORDS
========================================================= */

exports.list = async (
  req,
  res,
  next
) => {
  try {
    const filter = {};
    if (req.query.showDrafts !== 'true') {
      filter.tender_number = { $not: /^DRAFT-/i };
    }

    const records =
      await Record.find(filter)
        .populate('awarded_supplier')
        .sort({
          created_at: -1
        });

    const allDocs =
      await RecordDocument
        .find({})
        .sort({
          uploaded_at: 1
        });

    const docsByRecordId = {};

    allDocs.forEach((doc) => {
      const recordId =
        doc.record_id.toString();

      if (
        !docsByRecordId[
          recordId
        ]
      ) {
        docsByRecordId[
          recordId
        ] = [];
      }

      docsByRecordId[
        recordId
      ].push(doc);
    });

    const items =
      records.map(
        (record) => {
          const recordId =
            record._id.toString();

          return formatRecord(
            record,
            docsByRecordId[
              recordId
            ] || []
          );
        }
      );

    res.json(items);
  } catch (err) {
    console.error(err);
    next(err);
  }
};

/* =========================================================
   CREATE RECORD
========================================================= */

exports.create = async (
  req,
  res,
  next
) => {
  try {
    const insertData =
      mapRecordInput(
        req.body
      );

    // Default workflow_stage to clerk1_pending on creation if not provided
    if (!insertData.workflow_stage) {
      insertData.workflow_stage = 'clerk1_pending';
    }

    const isDraftRequested = req.body.isDraft === true || req.body.is_draft === true || req.query.draft === 'true';
    if (isDraftRequested) {
      insertData.is_draft = true;
    }

    // Duplicate check on full tender number if provided
    if (insertData.tender_number && !String(insertData.tender_number).startsWith('DRAFT-')) {
      const existing = await Record.findOne({
        tender_number: new RegExp(`^${String(insertData.tender_number).trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i')
      }).select('_id tender_number is_draft workflow_stage description category').lean();
      if (existing) {
        return res.status(409).json({
          message: `Tender Number "${insertData.tender_number}" already exists`,
          existingRecord: {
            id: existing._id.toString(),
            tenderNumber: existing.tender_number || insertData.tender_number,
            isDraft: Boolean(existing.is_draft),
            workflowStage: existing.workflow_stage || 'clerk1_pending',
            description: existing.description || '',
            category: existing.category || ''
          }
        });
      }
    }

    // If tender number is missing or empty, assign a temporary draft number
    if (!insertData.tender_number || String(insertData.tender_number).trim() === '') {
      if (insertData.tender_seq && String(insertData.tender_seq).trim()) {
        const tType = insertData.tender_type || 'T';
        const tYear = insertData.tender_year || new Date().getFullYear().toString();
        insertData.tender_number = `WPSII/${tType}/${tYear}/${String(insertData.tender_seq).trim()}`;
      } else {
        const ts = Date.now().toString(36).toUpperCase();
        const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
        insertData.tender_number = `DRAFT-${ts}-${rand}`;
        insertData.is_draft = true;
      }
    }
    // ─────────────────────────────────────────────────────────────────────

    const record =
      await Record.create(
        insertData
      );

    // Automatically create or synchronize linked TenderOpeningSheet
    if (record.opening_sheet_type) {
      await syncLinkedOpeningSheet(record, req.user, insertData.opening_sheet_data);
    }

    const item =
      formatRecord(
        record,
        []
      );

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        insertData.is_draft ? 'tender:draft_saved' : 'create:record',

      message:
        insertData.is_draft ? `Saved draft record ${item.tenderNumber}` : `Created record ${item.tenderNumber}`
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    /*
     * Trigger notifications for a newly created record.
     * Empty previousRecord allows initial Award/TEC/Completion
     * values to be detected as transitions.
     */
    await handleRecordTransitions({
      env: process.env,
      previousRecord: {},
      updatedRecord: record.toObject()
    }).catch((err) =>
      console.error(
        'Record notification error:',
        err
      )
    );

    /*
     * Trigger automatic BEC appointment emails if committee members assigned on creation.
     * Committee number is optional — emails fire as long as at least Chairman is set.
     */
    let emailSummary = null;
    const newCommitteeNum = (record.tec_committee_number || '').trim();
    const newChairman = (record.tec_chairman || '').trim();
    if (newChairman) {
      try {
        const committeeDoc = newCommitteeNum
          ? await Committee.findOne({ committee_number: newCommitteeNum })
          : null;
        const committeeData = {
          committeeNumber: newCommitteeNum || '',
          chairman: record.tec_chairman || record.bec?.chairman?.name || committeeDoc?.member1 || '',
          member1: record.tec_member1 || record.bec?.member1?.name || committeeDoc?.member2 || '',
          member2: record.tec_member2 || record.bec?.member2?.name || committeeDoc?.member3 || '',
          member3: record.tec_member3 || record.bec?.member3?.name || committeeDoc?.member4 || '',
          becSlots: record.bec || null,
          additionalMembers: committeeDoc?.additional_members || []
        };
        const sentByUser = {
          name: req.user?.name || 'User',
          email: req.user?.email || 'unknown',
          designation: req.user?.designation || req.user?.role || 'Clerk 1 (Procurement)',
          phone: req.user?.phone || '',
          role: req.user?.role || '',
          ip: req.ip || req.connection?.remoteAddress || ''
        };
        // Trigger emails in background; non-blocking so tender save is never delayed
        sendBecCommitteeEmails(record, committeeData, { sentByUser, committeeVersion: `create_${record._id}` }).catch(err => {
          console.error('[BEC Email] Error sending appointment emails on create:', err.message);
        });
      } catch (becEmailErr) {
        console.error('[BEC Email] Setup error on create:', becEmailErr.message);
      }
    }

    const responseItem = {
      ...item
    };

    res
      .status(201)
      .json(responseItem);

  } catch (err) {
    if (
      err.code === 11000
    ) {
      return res
        .status(409)
        .json({
          message:
            'Tender number already exists'
        });
    }

    next(err);
  }
};

/* =========================================================
   GET RECORD
========================================================= */

exports.get = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      ).populate('awarded_supplier');

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    const docs =
      await RecordDocument
        .find({
          record_id:
            record._id
        })
        .sort({
          uploaded_at: 1
        });

    res.json(
      formatRecord(
        record,
        docs
      )
    );

  } catch (err) {
    next(err);
  }
};

/* =========================================================
   UPDATE RECORD
========================================================= */

exports.update = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    // ── STAGE-BASED ENFORCEMENT ON UPDATE ──
    const userRole = normalizeRole(req.user?.role);
    const stage = record.workflow_stage || 'clerk1_pending';
    const isBypass = userRole === 'admin' || userRole === 'super_admin';

    if (!isBypass) {
      if (userRole === 'clerk1') {
        if (stage !== 'clerk1_pending') {
          return res.status(403).json({
            message: 'You have already submitted this record.'
          });
        }
      } else if (userRole === 'clerk2') {
        if (stage === 'clerk1_pending') {
          return res.status(403).json({
            message: 'This record is not at your stage yet.'
          });
        } else if (stage !== 'clerk2_pending') {
          return res.status(403).json({
            message: 'You have already submitted this record.'
          });
        }
      } else if (userRole === 'clerk3') {
        if (stage === 'clerk1_pending' || stage === 'clerk2_pending') {
          return res.status(403).json({
            message: 'This record is not at your stage yet.'
          });
        } else if (stage !== 'clerk3_pending') {
          return res.status(403).json({
            message: 'You have already submitted this record.'
          });
        }
      } else {
        return res.status(403).json({
          message: 'Access denied. You do not have permission to edit this record.'
        });
      }
    }

    /*
     * Keep the original values before applying updates.
     * Notification transition detection needs both states.
     */
    const previousRecord =
      record.toObject();

    const updates =
      mapRecordInput(
        req.body
      );

    // Preserve any existing legacy bid_bonds[].branch when Section 5 omits branch in updates
    if (Array.isArray(updates.bid_bonds) && Array.isArray(previousRecord.bid_bonds) && previousRecord.bid_bonds.length > 0) {
      const prevBondsByBidderId = new Map();
      previousRecord.bid_bonds.forEach((b) => {
        if (b && b.bidderId) {
          prevBondsByBidderId.set(String(b.bidderId), b);
        }
      });

      updates.bid_bonds = updates.bid_bonds.map((item, idx) => {
        if (!item || typeof item !== 'object' || item.branch !== undefined) {
          return item;
        }
        let prevMatch = item.bidderId ? prevBondsByBidderId.get(String(item.bidderId)) : null;
        if (!prevMatch) {
          const sameIdx = previousRecord.bid_bonds[idx];
          if (sameIdx && (sameIdx.bidderName || '') === (item.bidderName || '')) {
            prevMatch = sameIdx;
          }
        }
        if (prevMatch && prevMatch.branch !== undefined && prevMatch.branch !== '') {
          return { ...item, branch: prevMatch.branch };
        }
        return item;
      });
    }

    // If clerk1 edits an existing tender, do NOT overwrite or clear existing bid_closing_date
    if (userRole === 'clerk1') {
      delete updates.bid_closing_date;

      // If Clerk 1 changed any Bid Bond field, reset verification to "pending" and notify Clerk 3
      const bondFields = ['bid_bond_number', 'bid_bond_type', 'bid_bond_bank', 'bid_validity_period'];
      const bondChanged = bondFields.some(f => {
        if (updates[f] === undefined) return false;
        const oldVal = previousRecord[f] instanceof Date ? previousRecord[f].toISOString().slice(0, 10) : (previousRecord[f] || '');
        const newVal = updates[f] instanceof Date ? updates[f].toISOString().slice(0, 10) : (updates[f] || '');
        return String(oldVal) !== String(newVal);
      });

      if (bondChanged && previousRecord.bid_bond_verification_status !== 'pending') {
        updates.bid_bond_verification_status = 'pending';
        updates.bid_bond_verified_by = '';
        updates.bid_bond_verified_at = null;
        updates.bid_bond_verification_note = '';

        try {
          const { sendNotification } = require('../utils/notificationHelper');
          sendNotification({
            role: 'clerk3',
            title: 'Bid Bond Updated',
            message: `Clerk 1 updated the Bid Bond details for tender ${record.tender_number}. Re-verification required.`,
            tenderId: record._id.toString(),
            tenderNumber: record.tender_number
          }).catch(e => console.error('Notification error:', e));
        } catch (e) {
          console.error('sendNotification require error:', e);
        }
      }
    }

    // Reconstruct tender number if currently DRAFT or missing but seq is provided
    if ((!updates.tender_number || String(updates.tender_number).startsWith('DRAFT-')) && (updates.tender_seq || record.tender_seq)) {
      const seqVal = updates.tender_seq || record.tender_seq;
      if (seqVal && String(seqVal).trim()) {
        const tType = updates.tender_type || record.tender_type || 'T';
        const tYear = updates.tender_year || record.tender_year || new Date().getFullYear().toString();
        updates.tender_number = `WPSII/${tType}/${tYear}/${String(seqVal).trim()}`;
      }
    }

    // Duplicate check if tender number is provided/updated
    if (updates.tender_number && !String(updates.tender_number).startsWith('DRAFT-')) {
      const existing = await Record.findOne({
        _id: { $ne: record._id },
        tender_number: new RegExp(`^${String(updates.tender_number).trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}$`, 'i')
      }).select('_id tender_number is_draft workflow_stage description category').lean();
      if (existing) {
        return res.status(409).json({
          message: `Tender Number "${updates.tender_number}" already exists`,
          existingRecord: {
            id: existing._id.toString(),
            tenderNumber: existing.tender_number || updates.tender_number,
            isDraft: Boolean(existing.is_draft),
            workflowStage: existing.workflow_stage || 'clerk1_pending',
            description: existing.description || '',
            category: existing.category || ''
          }
        });
      }
    }

    Object.assign(
      record,
      updates
    );

    const updated =
      await record.save();

    // Automatically update or synchronize linked TenderOpeningSheet
    if (updated.opening_sheet_type || (updates.tender_number && updates.tender_number !== previousRecord.tender_number) || (updates.description && updates.description !== previousRecord.description)) {
      await syncLinkedOpeningSheet(updated, req.user, updates.opening_sheet_data);
    }

    const docs =
      await RecordDocument
        .find({
          record_id:
            updated._id
        })
        .sort({
          uploaded_at: 1
        });

    const item =
      formatRecord(
        updated,
        docs
      );

    let auditType = 'update:record';
    let auditMessage = `Updated record ${item.tenderNumber}`;
    if (updated.is_draft) {
      auditType = 'tender:draft_saved';
      auditMessage = `Saved draft record ${item.tenderNumber}`;
    } else if (req.body._adminPartUpdate) {
      auditMessage = `Updated ${req.body._adminPartUpdate} for record ${item.tenderNumber}`;
    }

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        auditType,

      message:
        auditMessage,

      ip_address: req.ip || req.connection?.remoteAddress || '',
      ipAddress: req.ip || req.connection?.remoteAddress || ''
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    /*
     * Trigger Award / TEC / Completion notifications
     * only when the relevant values transition.
     */
    await handleRecordTransitions({
      env: process.env,
      previousRecord,
      updatedRecord: updated.toObject()
    }).catch((err) =>
      console.error(
        'Record notification error:',
        err
      )
    );

    /*
     * Trigger BEC Committee appointment emails if committee changed or was newly assigned.
     * Committee number is optional — emails fire as long as at least Chairman is set.
     * Only send to newly added or changed members, not unchanged ones.
     */
    let emailSummary = null;
    const prevCommNum = (previousRecord.tec_committee_number || '').trim();
    const currCommNum = (updated.tec_committee_number || '').trim();
    const prevChairman = (previousRecord.tec_chairman || '').trim();
    const currChairman = (updated.tec_chairman || '').trim();
    const prevM1 = (previousRecord.tec_member1 || '').trim();
    const currM1 = (updated.tec_member1 || '').trim();
    const prevM2 = (previousRecord.tec_member2 || '').trim();
    const currM2 = (updated.tec_member2 || '').trim();
    const prevM3 = (previousRecord.tec_member3 || '').trim();
    const currM3 = (updated.tec_member3 || '').trim();

    const changedSlots = [];
    if (currChairman && currChairman !== prevChairman) changedSlots.push('chairman');
    if (currM1 && currM1 !== prevM1) changedSlots.push('member1');
    if (currM2 && currM2 !== prevM2) changedSlots.push('member2');
    if (currM3 && currM3 !== prevM3) changedSlots.push('member3');

    // If committee number changed or newly set, notify all members
    const isNewCommitteeAssignment = (!prevChairman && currChairman) || (currCommNum && currCommNum !== prevCommNum);

    if (isNewCommitteeAssignment || changedSlots.length > 0) {
      try {
        const committeeDoc = currCommNum
          ? await Committee.findOne({ committee_number: currCommNum })
          : null;
        const committeeData = {
          committeeNumber: currCommNum || '',
          chairman: updated.tec_chairman || updated.bec?.chairman?.name || committeeDoc?.member1 || '',
          member1: updated.tec_member1 || updated.bec?.member1?.name || committeeDoc?.member2 || '',
          member2: updated.tec_member2 || updated.bec?.member2?.name || committeeDoc?.member3 || '',
          member3: updated.tec_member3 || updated.bec?.member3?.name || committeeDoc?.member4 || '',
          becSlots: updated.bec || null,
          additionalMembers: committeeDoc?.additional_members || []
        };
        const sentByUser = {
          name: req.user?.name || 'User',
          email: req.user?.email || 'unknown',
          designation: req.user?.designation || req.user?.role || 'Clerk 1 (Procurement)',
          phone: req.user?.phone || '',
          role: req.user?.role || '',
          ip: req.ip || req.connection?.remoteAddress || ''
        };
        // If it's a new assignment, send to all; otherwise only send to changed slots
        const onlySlots = isNewCommitteeAssignment ? null : changedSlots;
        sendBecCommitteeEmails(updated, committeeData, {
          sentByUser,
          previousCommitteeNumber: prevCommNum,
          onlySlots,
          committeeVersion: `update_${updated._id}_${Date.now()}`
        }).catch(err => {
          console.error('[BEC Email] Error sending appointment emails on update:', err.message);
        });
      } catch (becEmailErr) {
        console.error('[BEC Email] Setup error on update:', becEmailErr.message);
      }
    }

    const responseItem = {
      ...item
    };

    res.json(responseItem);

  } catch (err) {
    if (
      err.code === 11000
    ) {
      return res
        .status(400)
        .json({
          message:
            'Tender number already exists'
        });
    }

    next(err);
  }
};

/* =========================================================
   DELETE RECORD
========================================================= */

exports.remove = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Not found'
        });
    }

    const userRole = normalizeRole(req.user?.role);
    const isDraft = record.is_draft === true || String(record.tender_number || '').startsWith('DRAFT-');
    const isSubmitted = record.is_submitted === true || record.workflow_stage === 'submitted' || record.workflow_stage === 'clerk2_pending';

    if (userRole === 'clerk1') {
      return res.status(403).json({
        message: 'Clerk 1 is not allowed to delete tender records'
      });
    }

    if (userRole !== 'super_admin' && userRole !== 'admin') {
      return res.status(403).json({
        message: 'Access denied. You do not have permission to delete this record.'
      });
    }

    const recordFolder =
      path.join(
        UPLOAD_ROOT,
        record._id.toString()
      );

    /*
     * Delete linked TenderOpeningSheet
     */
    await TenderOpeningSheet
      .deleteMany({
        tender_id:
          record._id
      });

    /*
     * Delete MongoDB document
     * metadata first.
     */
    await RecordDocument
      .deleteMany({
        record_id:
          record._id
      });

    /*
     * Delete notification logs
     * belonging to this record.
     */
    await NotificationLog
      .deleteMany({
        record_id:
          record._id
      });

    /*
     * Delete record.
     */
    await Record
      .findByIdAndDelete(
        record._id
      );

    /*
     * Delete all physical files
     * belonging to this record.
     */
    await fs.rm(
      recordFolder,
      {
        recursive: true,
        force: true
      }
    );

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        'delete:record',

      message:
        `Deleted record ${
          record.tender_number ||
          record._id
        }`
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    res.json({
      message:
        'Deleted'
    });

  } catch (err) {
    next(err);
  }
};

/* =========================================================
   EXCEL IMPORT HELPERS
========================================================= */

const cleanExcelText = (
  value
) => {
  if (
    value === undefined ||
    value === null
  ) {
    return '';
  }

  return String(
    value
  ).trim();
};

const normalizeExcelHeader = (
  value
) => {
  return cleanExcelText(
    value
  )
    .toLowerCase()
    .replace(
      /\r?\n/g,
      ' '
    )
    .replace(
      /[_-]+/g,
      ' '
    )
    .replace(
      /\s+/g,
      ' '
    )
    .trim();
};

const excelDateToISO = (
  value
) => {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return null;
  }

  /*
   * XLSX can return
   * JavaScript Date objects.
   */
  if (
    value instanceof Date &&
    !Number.isNaN(
      value.getTime()
    )
  ) {
    return value
      .toISOString()
      .slice(0, 10);
  }

  /*
   * Excel serial date.
   */
  if (
    typeof value ===
    'number'
  ) {
    const parsed =
      XLSX.SSF
        .parse_date_code(
          value
        );

    if (parsed) {
      const year =
        String(
          parsed.y
        ).padStart(
          4,
          '0'
        );

      const month =
        String(
          parsed.m
        ).padStart(
          2,
          '0'
        );

      const day =
        String(
          parsed.d
        ).padStart(
          2,
          '0'
        );

      return (
        `${year}-` +
        `${month}-` +
        `${day}`
      );
    }
  }

  const text =
    cleanExcelText(
      value
    );

  if (!text) {
    return null;
  }

  /*
   * dd/mm/yyyy
   * or dd-mm-yyyy
   */
  const slashMatch =
    text.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/
    );

  if (slashMatch) {
    const [
      ,
      day,
      month,
      year
    ] = slashMatch;

    return (
      `${year}-` +
      `${month.padStart(
        2,
        '0'
      )}-` +
      `${day.padStart(
        2,
        '0'
      )}`
    );
  }

  const parsedDate =
    new Date(text);

  if (
    !Number.isNaN(
      parsedDate.getTime()
    )
  ) {
    return parsedDate
      .toISOString()
      .slice(0, 10);
  }

  return null;
};

const findExcelValue = (
  row,
  aliases
) => {
  for (
    const alias
    of aliases
  ) {
    const normalizedAlias =
      normalizeExcelHeader(
        alias
      );

    if (
      Object.prototype
        .hasOwnProperty
        .call(
          row,
          normalizedAlias
        )
    ) {
      return row[
        normalizedAlias
      ];
    }
  }

  return undefined;
};

const addTextField = (
  target,
  key,
  value
) => {
  const text =
    cleanExcelText(
      value
    );

  /*
   * Blank Excel values
   * do not overwrite
   * existing DB values.
   */
  if (text) {
    target[key] =
      text;
  }
};

const addDateField = (
  target,
  key,
  value
) => {
  const text =
    cleanExcelText(
      value
    );

  if (!text) {
    return {
      status:
        'blank'
    };
  }

  const parsed =
    excelDateToISO(
      value
    );

  if (!parsed) {
    return {
      status:
        'invalid',

      value:
        text
    };
  }

  target[key] =
    parsed;

  return {
    status:
      'valid',

    value:
      parsed
  };
};

/* =========================================================
   PREVIEW EXCEL - NO DATABASE WRITES
========================================================= */

exports.previewExcel = async (
  req,
  res,
  next
) => {
  try {
    if (
      !req.file ||
      !req.file.buffer
    ) {
      return res
        .status(400)
        .json({
          message:
            'Please select an Excel file'
        });
    }

    const workbook =
      XLSX.read(
        req.file.buffer,
        {
          type:
            'buffer',

          cellDates:
            true
        }
      );

    const sheetName =
      workbook.SheetNames.find(
        (name) =>
          name
            .trim()
            .toLowerCase() ===
          'pending tec'
      );

    if (!sheetName) {
      return res
        .status(400)
        .json({
          message:
            'Pending TEC sheet was not found in this workbook',

          availableSheets:
            workbook.SheetNames
        });
    }

    const sheet =
      workbook.Sheets[
        sheetName
      ];

    const matrix =
      XLSX.utils
        .sheet_to_json(
          sheet,
          {
            header: 1,
            defval: '',
            raw: true
          }
        );

    const headerRowIndex =
      matrix.findIndex(
        (row) =>
          Array.isArray(row) &&
          row.some(
            (cell) =>
              normalizeExcelHeader(
                cell
              ) ===
              'tender number'
          )
      );

    if (
      headerRowIndex === -1
    ) {
      return res
        .status(400)
        .json({
          message:
            'Could not find the Tender Number header in the Pending TEC sheet'
        });
    }

    const rawHeaders =
      matrix[
        headerRowIndex
      ].map(
        (value) =>
          cleanExcelText(
            value
          )
      );

    const normalizedHeaders =
      rawHeaders.map(
        normalizeExcelHeader
      );

    const sourceRows =
      matrix.slice(
        headerRowIndex + 1
      );

    const warnings = [];

    const tenderNumbers =
      new Set();

    let nonBlankRows = 0;
    let validTenderRows = 0;
    let duplicateTenderNumbers = 0;

    const dateHeaders = [
      'Bid Closing date',
      'File sent to TEC on',
      'File sent to TEC on second time',
      'Bid Validity Period',
      'Start date of the service agreement',
      'End date of the service agreement'
    ];

    sourceRows.forEach(
      (values, index) => {
        if (
          !Array.isArray(
            values
          ) ||
          !values.some(
            (value) =>
              cleanExcelText(
                value
              ) !== ''
          )
        ) {
          return;
        }

        nonBlankRows += 1;

        const excelRowNumber =
          headerRowIndex +
          index +
          2;

        const normalizedRow =
          {};

        normalizedHeaders
          .forEach(
            (
              header,
              columnIndex
            ) => {
              if (header) {
                normalizedRow[
                  header
                ] =
                  values[
                    columnIndex
                  ];
              }
            }
          );

        const tenderNumber =
          cleanExcelText(
            findExcelValue(
              normalizedRow,
              [
                'Tender Number'
              ]
            )
          );

        if (!tenderNumber) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'Tender Number',

            message:
              'Tender Number is missing — row will be skipped'
          });

          return;
        }

        validTenderRows += 1;

        if (
          tenderNumbers.has(
            tenderNumber
          )
        ) {
          duplicateTenderNumbers +=
            1;

          warnings.push({
            row:
              excelRowNumber,

            field:
              'Tender Number',

            message:
              `Duplicate Tender Number: ${tenderNumber} — last occurrence will be used`
          });
        }

        tenderNumbers.add(
          tenderNumber
        );

        dateHeaders.forEach(
          (header) => {
            const value =
              findExcelValue(
                normalizedRow,
                [header]
              );

            if (
              value !==
                undefined &&
              value !== null &&
              cleanExcelText(
                value
              ) !== '' &&
              !excelDateToISO(
                value
              )
            ) {
              warnings.push({
                row:
                  excelRowNumber,

                field:
                  header,

                message:
                  `Invalid date: ${cleanExcelText(
                    value
                  )} — field will be skipped`
              });
            }
          }
        );
        const excelCat = cleanExcelText(findExcelValue(normalizedRow, ['Category']));
        const excelPl = cleanExcelText(findExcelValue(normalizedRow, ['PL Code', 'PL code', 'PLCode']));
        if (isPlCodeRequired(excelCat) && !excelPl) {
          warnings.push({
            row: excelRowNumber,
            field: 'PL Code',
            message: `PL Code is required for ${excelCat || 'Materials'} tenders`
          });
        } else if (excelPl && !/^[A-Z]\d{4}$/.test(excelPl.toUpperCase())) {
          warnings.push({
            row: excelRowNumber,
            field: 'PL Code',
            message: "PL Code must be one letter followed by 4 digits (for example A0012)"
          });
        }
      }
    );

    return res.json({
      message:
        'Excel validation preview completed. No database records were changed.',

      dryRun:
        true,

      fileName:
        req.file.originalname,

      sheet:
        sheetName,

      headerRow:
        headerRowIndex + 1,

      headers:
        rawHeaders.filter(
          Boolean
        ),

      nonBlankRows,

      validTenderRows,

      uniqueTenderNumbers:
        tenderNumbers.size,

      duplicateTenderNumbers,

      warningCount:
        warnings.length,

      blockingErrorCount:
        0,

      validationErrorCount:
        warnings.length,

      errors:
        warnings.slice(
          0,
          100
        )
    });

  } catch (err) {
    console.error(
      'Excel preview failed:',
      err
    );

    next(err);
  }
};

/* =========================================================
   IMPORT EXCEL
========================================================= */

exports.importExcel = async (
  req,
  res,
  next
) => {
  try {
    if (
      !req.file ||
      !req.file.buffer
    ) {
      return res
        .status(400)
        .json({
          message:
            'Please select an Excel file'
        });
    }

    /* -----------------------------
       Read Workbook
    ----------------------------- */

    const workbook =
      XLSX.read(
        req.file.buffer,
        {
          type:
            'buffer',

          cellDates:
            true
        }
      );

    /* -----------------------------
       Find Pending TEC sheet
    ----------------------------- */

    const sheetName =
      workbook.SheetNames.find(
        (name) =>
          name
            .trim()
            .toLowerCase() ===
          'pending tec'
      );

    if (!sheetName) {
      return res
        .status(400)
        .json({
          message:
            'Pending TEC sheet was not found in this workbook',

          availableSheets:
            workbook.SheetNames
        });
    }

    const sheet =
      workbook.Sheets[
        sheetName
      ];

    /* -----------------------------
       Convert Sheet -> Array
    ----------------------------- */

    const matrix =
      XLSX.utils
        .sheet_to_json(
          sheet,
          {
            header: 1,
            defval: '',
            raw: true
          }
        );

    /* -----------------------------
       Detect Header Row
    ----------------------------- */

    const headerRowIndex =
      matrix.findIndex(
        (row) =>
          Array.isArray(row) &&
          row.some(
            (cell) =>
              normalizeExcelHeader(
                cell
              ) ===
              'tender number'
          )
      );

    if (
      headerRowIndex === -1
    ) {
      return res
        .status(400)
        .json({
          message:
            'Could not find the Tender Number header in the Pending TEC sheet'
        });
    }

    const headers =
      matrix[
        headerRowIndex
      ].map(
        normalizeExcelHeader
      );

    /*
     * Pending TEC contains
     * two Remarks columns.
     * Use FIRST Remarks column.
     */
    const remarkColumnIndexes =
      headers
        .map(
          (
            header,
            index
          ) =>
            header ===
            'remarks'
              ? index
              : -1
        )
        .filter(
          (index) =>
            index !== -1
        );

    const sourceRows =
      matrix.slice(
        headerRowIndex + 1
      );

    /* -----------------------------
       Parse Records
    ----------------------------- */

    const rowsByTenderNumber =
      new Map();

    const warnings = [];

    let skipped = 0;

    sourceRows.forEach(
      (values, index) => {
        const excelRowNumber =
          headerRowIndex +
          index +
          2;

        const normalizedRow =
          {};

        headers.forEach(
          (
            header,
            columnIndex
          ) => {
            if (header) {
              normalizedRow[
                header
              ] =
                values[
                  columnIndex
                ];
            }
          }
        );

        const hasAnyValue =
          values.some(
            (value) =>
              cleanExcelText(
                value
              )
          );

        /*
         * Ignore completely
         * blank rows.
         */
        if (!hasAnyValue) {
          return;
        }

        const tenderNumber =
          cleanExcelText(
            findExcelValue(
              normalizedRow,
              [
                'Tender Number',
                'Tender No',
                'Tender No.'
              ]
            )
          );

        if (!tenderNumber) {
          skipped += 1;

          warnings.push({
            row:
              excelRowNumber,

            field:
              'Tender Number',

            message:
              'Tender Number is missing — row skipped'
          });

          return;
        }

        const record = {
          tender_number:
            tenderNumber
        };

        /* -------------------------
           Verified Mapping
        ------------------------- */

        addTextField(
          record,
          'pl_code',
          findExcelValue(
            normalizedRow,
            ['PL Code', 'PL code', 'PLCode']
          )
        );

        addTextField(
          record,
          'relevant_to',
          findExcelValue(
            normalizedRow,
            ['Relevant To']
          )
        );

        addTextField(
          record,
          'category',
          findExcelValue(
            normalizedRow,
            ['Category']
          )
        );

        addTextField(
          record,
          'description',
          findExcelValue(
            normalizedRow,
            ['Description']
          )
        );

        addTextField(
          record,
          'other',
          findExcelValue(
            normalizedRow,
            ['Other']
          )
        );

        const bidClosingResult =
          addDateField(
            record,
            'bid_closing_date',
            findExcelValue(
              normalizedRow,
              [
                'Bid Closing date'
              ]
            )
          );

        if (
          bidClosingResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'Bid Closing date',

            message:
              `Invalid date: ${bidClosingResult.value} — field skipped`
          });
        }

        const fileSentResult =
          addDateField(
            record,
            'file_sent_to_tec_date',
            findExcelValue(
              normalizedRow,
              [
                'File sent to TEC on'
              ]
            )
          );

        if (
          fileSentResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'File sent to TEC on',

            message:
              `Invalid date: ${fileSentResult.value} — field skipped`
          });
        }

        const fileSentSecondResult =
          addDateField(
            record,
            'file_sent_to_tec_second_time',
            findExcelValue(
              normalizedRow,
              [
                'File sent to TEC on second time'
              ]
            )
          );

        if (
          fileSentSecondResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'File sent to TEC on second time',

            message:
              `Invalid date: ${fileSentSecondResult.value} — field skipped`
          });
        }

        const bidValidityResult =
          addDateField(
            record,
            'bid_validity_period',
            findExcelValue(
              normalizedRow,
              [
                'Bid Validity Period'
              ]
            )
          );

        if (
          bidValidityResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'Bid Validity Period',

            message:
              `Invalid date: ${bidValidityResult.value} — field skipped`
          });
        }

        /*
         * FIRST Remarks column only.
         */
        const firstRemarkValue =
          remarkColumnIndexes
            .length > 0
            ? values[
                remarkColumnIndexes[
                  0
                ]
              ]
            : undefined;

        addTextField(
          record,
          'remark',
          firstRemarkValue
        );

        addTextField(
          record,
          'status',
          findExcelValue(
            normalizedRow,
            ['Status']
          )
        );

        addTextField(
          record,
          'tec_chairman',
          findExcelValue(
            normalizedRow,
            ['TEC Chairman']
          )
        );

        addTextField(
          record,
          'tec_member1',
          findExcelValue(
            normalizedRow,
            ['Member 1']
          )
        );

        addTextField(
          record,
          'tec_member2',
          findExcelValue(
            normalizedRow,
            [
              'Member 2 (Acc Assistant)'
            ]
          )
        );

        addTextField(
          record,
          'tec_member3',
          findExcelValue(
            normalizedRow,
            [
              'Member 3 (Optional)',
              'Member 3'
            ]
          )
        );

        addTextField(
          record,
          'awarded_to',
          findExcelValue(
            normalizedRow,
            ['Awarded To']
          )
        );

        const serviceStartResult =
          addDateField(
            record,
            'service_agreement_start_date',
            findExcelValue(
              normalizedRow,
              [
                'Start date of the service agreement'
              ]
            )
          );

        if (
          serviceStartResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'Start date of the service agreement',

            message:
              `Invalid date: ${serviceStartResult.value} — field skipped`
          });
        }

        const serviceEndResult =
          addDateField(
            record,
            'service_agreement_end_date',
            findExcelValue(
              normalizedRow,
              [
                'End date of the service agreement'
              ]
            )
          );

        if (
          serviceEndResult
            .status ===
          'invalid'
        ) {
          warnings.push({
            row:
              excelRowNumber,

            field:
              'End date of the service agreement',

            message:
              `Invalid date: ${serviceEndResult.value} — field skipped`
          });
        }

        /*
         * NOT imported intentionally:
         *
         * e-mail
         * Previous Tender Number
         * Previous agreement dates
         * Delay columns
         *
         * Mapping is not confirmed.
         */

        /* -------------------------
           Duplicate inside Excel
        ------------------------- */

        if (
          rowsByTenderNumber
            .has(
              tenderNumber
            )
        ) {
          skipped += 1;

          warnings.push({
            row:
              excelRowNumber,

            field:
              'Tender Number',

            message:
              `Duplicate Tender Number: ${tenderNumber} — last occurrence used`
          });
        }

        /*
         * Last occurrence wins.
         */
        rowsByTenderNumber
          .set(
            tenderNumber,
            record
          );
      }
    );

    const importedRows =
      Array.from(
        rowsByTenderNumber
          .values()
      );

    if (
      importedRows.length ===
      0
    ) {
      return res
        .status(400)
        .json({
          message:
            'No valid tender records were found in the Pending TEC sheet',

          skipped,

          warningCount:
            warnings.length,

          warnings:
            warnings.slice(
              0,
              100
            ),

          errors:
            warnings.slice(
              0,
              100
            )
        });
    }

    /* =====================================================
       FIND EXISTING RECORDS - MONGODB
    ===================================================== */

    const tenderNumbers =
      importedRows.map(
        (row) =>
          row.tender_number
      );

    const existingRecords =
      await Record
        .find({
          tender_number: {
            $in:
              tenderNumbers
          }
        })
        .select(
          'tender_number'
        )
        .lean();

    const existingTenderNumbers =
      new Set(
        existingRecords.map(
          (record) =>
            record.tender_number
        )
      );

    const created =
      importedRows.filter(
        (row) =>
          !existingTenderNumbers
            .has(
              row.tender_number
            )
      ).length;

    const updated =
      importedRows.length -
      created;

    /* =====================================================
       MONGODB BULK UPSERT

       IMPORTANT:

       imported record contains only
       non-blank / valid Excel values.

       Therefore $set preserves
       existing DB values when Excel
       cells are blank or invalid.
    ===================================================== */

    const operations =
      importedRows.map(
        (record) => ({
          updateOne: {
            filter: {
              tender_number:
                record.tender_number
            },

            update: {
              $set:
                record
            },

            upsert:
              true
          }
        })
      );

    const writeChunkSize =
      100;

    for (
      let i = 0;
      i < operations.length;
      i += writeChunkSize
    ) {
      const chunk =
        operations.slice(
          i,
          i +
            writeChunkSize
        );

      await Record.bulkWrite(
        chunk,
        {
          ordered:
            false
        }
      );
    }

    /* =====================================================
       AUDIT LOG

       IMPORTANT:
       Do NOT trigger record notifications
       during historical Excel import.
    ===================================================== */

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        'import:records',

      message:
        `Imported ${req.file.originalname}: ` +
        `${created} created, ` +
        `${updated} updated, ` +
        `${skipped} skipped`
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    /* =====================================================
       RESPONSE
    ===================================================== */

    res.json({
      message:
        'Excel import completed successfully',

      sheet:
        sheetName,

      total:
        importedRows.length,

      created,

      updated,

      skipped,

      warningCount:
        warnings.length,

      warnings:
        warnings.slice(
          0,
          100
        ),

      errors:
        warnings.slice(
          0,
          100
        )
    });

  } catch (err) {
    console.error(
      'Excel import failed:',
      err
    );

    next(err);
  }
};

/* =========================================================
   DOCUMENT MANAGEMENT
========================================================= */

exports.uploadDocuments = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const recordFolder =
      path.join(
        UPLOAD_ROOT,
        record._id.toString()
      );

    await fs.mkdir(
      recordFolder,
      {
        recursive:
          true
      }
    );

    const createdDocs =
      [];

    if (
      req.files &&
      req.files.length > 0
    ) {
      for (
        const file
        of req.files
      ) {
        const ext =
          path
            .extname(
              file.originalname
            )
            .toLowerCase();

        const cleanBase =
          path
            .basename(
              file.originalname,
              ext
            )
            .replace(
              /[^a-zA-Z0-9_-]/g,
              '_'
            );

        const uniqueSuffix =
          `${Date.now()}-${Math.round(
            Math.random() *
              1e9
          )}`;

        const storageFilename =
          `${cleanBase}-${uniqueSuffix}${ext}`;

        const absolutePath =
          path.join(
            recordFolder,
            storageFilename
          );

        /*
         * Save actual file
         * to local disk.
         */
        await fs.writeFile(
          absolutePath,
          file.buffer
        );

        /*
         * Store relative path
         * in MongoDB.
         */
        const relativePath =
          path
            .join(
              'tender-documents',
              record._id
                .toString(),
              storageFilename
            )
            .replace(
              /\\/g,
              '/'
            );

        try {
          const document =
            await RecordDocument
              .create({
                record_id:
                  record._id,

                file_name:
                  file.originalname,

                file_path:
                  relativePath,

                file_size:
                  file.size,

                mime_type:
                  file.mimetype
              });

          createdDocs.push(
            document
          );

        } catch (dbError) {
          /*
           * Roll back physical
           * file if metadata
           * creation fails.
           */
          await fs
            .unlink(
              absolutePath
            )
            .catch(
              () => {}
            );

          throw dbError;
        }
      }
    }

    const docs =
      await RecordDocument
        .find({
          record_id:
            record._id
        })
        .sort({
          uploaded_at: 1
        });

    const formattedDocs =
      docs.map(
        formatRecordDocument
      );

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        'document_upload',

      message:
        `Uploaded ${createdDocs.length} document(s) ` +
        `to Record ${
          record.tender_number ||
          record._id
        }`
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    res
      .status(201)
      .json({
        message:
          'Documents uploaded successfully',

        documents:
          formattedDocs
      });

  } catch (err) {
    next(err);
  }
};

/* =========================================================
   LIST DOCUMENTS
========================================================= */

exports.listDocuments = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const docs =
      await RecordDocument
        .find({
          record_id:
            record._id
        })
        .sort({
          uploaded_at: 1
        });

    res.json(
      docs.map(
        formatRecordDocument
      )
    );

  } catch (err) {
    next(err);
  }
};

/* =========================================================
   DOWNLOAD DOCUMENT
========================================================= */

exports.downloadDocument = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        ) ||
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.docId
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Document not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const doc =
      await RecordDocument
        .findOne({
          _id:
            req.params.docId,

          record_id:
            record._id
        });

    if (!doc) {
      return res
        .status(404)
        .json({
          message:
            'Document not found'
        });
    }

    const absolutePath =
      path.resolve(
        path.join(
          __dirname,
          '../../uploads',
          doc.file_path
        )
      );

    const allowedRoot =
      path.resolve(
        UPLOAD_ROOT
      );

    /*
     * Prevent path traversal.
     */
    if (
      absolutePath !==
        allowedRoot &&
      !absolutePath.startsWith(
        allowedRoot +
          path.sep
      )
    ) {
      return res
        .status(400)
        .json({
          message:
            'Invalid document path'
        });
    }

    try {
      await fs.access(
        absolutePath
      );
    } catch {
      return res
        .status(404)
        .json({
          message:
            'File not found in storage'
        });
    }

    res.setHeader(
      'Content-Type',
      doc.mime_type ||
        'application/octet-stream'
    );

    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(
        doc.file_name
      )}`
    );

    res.sendFile(
      absolutePath
    );

  } catch (err) {
    next(err);
  }
};

/* =========================================================
   DELETE DOCUMENT
========================================================= */

exports.deleteDocument = async (
  req,
  res,
  next
) => {
  try {
    if (
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.id
        ) ||
      !mongoose.Types
        .ObjectId
        .isValid(
          req.params.docId
        )
    ) {
      return res
        .status(404)
        .json({
          message:
            'Document not found'
        });
    }

    const record =
      await Record.findById(
        req.params.id
      );

    if (!record) {
      return res
        .status(404)
        .json({
          message:
            'Tender record not found'
        });
    }

    const doc =
      await RecordDocument
        .findOne({
          _id:
            req.params.docId,

          record_id:
            record._id
        });

    if (!doc) {
      return res
        .status(404)
        .json({
          message:
            'Document not found'
        });
    }

    const absolutePath =
      path.resolve(
        path.join(
          __dirname,
          '../../uploads',
          doc.file_path
        )
      );

    const allowedRoot =
      path.resolve(
        UPLOAD_ROOT
      );

    /*
     * Prevent path traversal.
     */
    if (
      absolutePath !==
        allowedRoot &&
      !absolutePath.startsWith(
        allowedRoot +
          path.sep
      )
    ) {
      return res
        .status(400)
        .json({
          message:
            'Invalid document path'
        });
    }

    /*
     * Delete physical file.
     *
     * ENOENT is allowed because
     * metadata should still be
     * removable if the file is
     * already missing.
     */
    try {
      await fs.unlink(
        absolutePath
      );
    } catch (err) {
      if (
        err.code !==
        'ENOENT'
      ) {
        throw err;
      }
    }

    /*
     * Delete MongoDB metadata.
     */
    await RecordDocument
      .findByIdAndDelete(
        doc._id
      );

    const docs =
      await RecordDocument
        .find({
          record_id:
            record._id
        })
        .sort({
          uploaded_at: 1
        });

    await AuditLog.create({
      user:
        req.user?.email,

      type:
        'document_delete',

      message:
        `Deleted document ${doc.file_name} ` +
        `from Record ${
          record.tender_number ||
          record._id
        }`
    }).catch((err) =>
      console.error(
        'AuditLog error:',
        err
      )
    );

    res.json({
      message:
        'Document deleted successfully',

      documents:
        docs.map(
          formatRecordDocument
        )
    });

  } catch (err) {
    next(err);
  }
};
