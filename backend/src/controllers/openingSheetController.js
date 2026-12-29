const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs').promises;
const Record = require('../models/Record');
const RecordDocument = require('../models/RecordDocument');
const Staff = require('../models/Staff');
const MaterialRecord = require('../models/MaterialRecord');
const PoleRecord = require('../models/PoleRecord');
const TenderOpeningSheet = require('../models/TenderOpeningSheet');
const AuditLog = require('../utils/auditLogger');
const { syncBidBondToTender } = require('../utils/bidBondSync');
const openingConfig = require('../config/openingSheetConfig');
const { formatPlCodeDisplay } = require('../utils/plCodeRule');
const { generateOpeningSheetPdf, formatDotDate, formatSpacedTenderNumber, formatTenderNumberForSheet } = require('../utils/openingSheetPdfGenerator');
const { generateOpeningSheetDocx } = require('../utils/openingSheetDocx');
const { normalizeDuplicateValue, isStandardDuplicateValue } = require('../utils/duplicateValue');
const { validateAndNormalizeCivilItems } = require('../utils/civilBoqCalc');

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads/tender-documents');

/**
 * Helper to match staff name with staff collection to auto-lookup designation
 */
async function lookupStaffDesignation(name) {
  if (!name || typeof name !== 'string') return '';
  const clean = name.trim();
  if (!clean) return '';
  const found = await Staff.findOne({
    name: { $regex: new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
  });
  return found?.designation || '';
}

/**
 * Determine smart default template based on tender category / description / material items
 */
async function determineDefaultSheetType(tender) {
  const registryMatch = openingConfig.resolveCategoryToSheetType(tender.category);
  if (registryMatch && openingConfig.hasOpeningSheetTemplate(registryMatch)) {
    return registryMatch;
  }

  const cat = String(tender.category || '').toLowerCase();
  const desc = String(tender.description || '').toLowerCase();
  const rel = String(tender.relevant_to || '').toLowerCase();

  if (cat.includes('canteen') || desc.includes('canteen') || rel.includes('canteen')) {
    return 'canteen_services';
  }
  if (cat.includes('it ') || cat === 'it' || desc.includes('computer') || desc.includes('laptop') || desc.includes('it equipment')) {
    return 'it_related_items';
  }
  if (cat.includes('janitorial') || desc.includes('janitorial') || rel.includes('janitorial')) {
    return 'janitorial_services';
  }
  if (cat.includes('pole') || desc.includes('pole') || cat.includes('concrete') || desc.includes('concrete') || cat.includes('pre-stressed') || desc.includes('pre-stressed') || desc.includes('prestressed')) {
    return 'poles_supply';
  }
  if (cat.includes('security') || desc.includes('security') || rel.includes('security')) {
    return 'security_services';
  }
  if (cat.includes('civil') || cat.includes('construction') || cat.includes('building works') ||
      cat.includes('renovation') || rel.includes('civil')) {
    return 'civil_boq_numbered';
  }
  if (cat.includes('vehicle') || desc.includes('vehicle') || desc.includes('hiring') || rel.includes('vehicle')) {
    return 'vehicle_hiring';
  }
  if (desc.includes('unserviceable') || desc.includes('disposal') || desc.includes('auction') || desc.includes('lot') ||
      cat.includes('unserviceable') || cat.includes('disposal') || cat.includes('auction') ||
      rel.includes('unserviceable') || rel.includes('disposal')) {
    return 'lot_wise_bids';
  }
  if (cat.includes('bolt') || desc.includes('bolt') || cat.includes('nut') || desc.includes('washer') || cat.includes('material 2')) {
    return 'bolts_nuts';
  }
  if (cat.includes('material') || cat.includes('good') || cat.includes('supply') ||
      desc.includes('supply') || desc.includes('material') || rel.includes('supply')) {
    return 'material_1';
  }

  // Check if tender has pole records
  const poleCount = await PoleRecord.countDocuments({ record_id: tender._id });
  if (poleCount > 0) {
    return 'poles_supply';
  }

  // Check if tender has material records
  const matCount = await MaterialRecord.countDocuments({ record_id: tender._id });
  if (matCount > 0) {
    return 'material_1';
  }

  return 'building_rental';
}

/**
 * Assembles merged opening sheet data for tender
 */
async function getMergedOpeningSheetData(tenderId) {
  const tender = await Record.findById(tenderId);
  if (!tender) return null;

  const saved = await TenderOpeningSheet.findOne({ tender_id: tenderId });

  // Sheet type: saved value > tender.opening_sheet_type > smart category-based default > building_rental
  const normalizedSavedType = saved?.sheet_type ? openingConfig.normalizeSheetType(saved.sheet_type) : '';
  const normalizedTenderType = tender.opening_sheet_type ? openingConfig.normalizeSheetType(tender.opening_sheet_type) : '';
  const validSavedType = openingConfig.hasOpeningSheetTemplate(normalizedSavedType) ? normalizedSavedType : '';
  const validTenderType = openingConfig.hasOpeningSheetTemplate(normalizedTenderType) ? normalizedTenderType : '';
  const sheetType = validSavedType || validTenderType || (await determineDefaultSheetType(tender));
  if (saved && validTenderType && validSavedType !== validTenderType) {
    const overridden = saved.overridden_fields || [];
    if (!overridden.includes('sheet_type')) {
      saved.sheet_type = validTenderType;
      await saved.save().catch(() => {});
    }
  }
  const templateConfig = openingConfig.TEMPLATES[sheetType] || openingConfig.TEMPLATES.building_rental;

  // Opening date prefers bid_open_date, falls back to bid_closing_date
  const defaultOpeningDate = tender.bid_open_date || tender.bid_closing_date || null;
  const openingDate = saved?.opening_date || defaultOpeningDate;

  // Committee members: saved committee or fallback to tender's TEC members
  let committee = [];
  if (saved && Array.isArray(saved.committee) && saved.committee.length > 0) {
    committee = saved.committee.map((m, idx) => ({
      name: m.name || '',
      designation: m.designation || '',
      order: m.order || idx + 1
    }));
  } else {
    // Fall back to TEC committee if present
    const tecList = [];
    if (tender.tec_chairman) tecList.push(tender.tec_chairman);
    if (tender.tec_member1) tecList.push(tender.tec_member1);
    if (tender.tec_member2) tecList.push(tender.tec_member2);
    if (tender.tec_member3) tecList.push(tender.tec_member3);

    for (let i = 0; i < tecList.length; i++) {
      const name = tecList[i];
      const designation = await lookupStaffDesignation(name);
      committee.push({
        name,
        designation,
        order: i + 1
      });
    }

    // Default to at least 3 rows if tender had no TEC committee
    if (committee.length === 0) {
      if (sheetType === 'poles_supply') {
        committee = [
          { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
        ];
      } else if (sheetType === 'janitorial_services') {
        committee = [
          { name: 'Ms. (Eng.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Cl.I', order: 3 }
        ];
      } else if (sheetType === 'security_services') {
        committee = [
          { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
        ];
      } else if (sheetType === 'vehicle_hiring') {
        committee = [
          { name: 'Eng.(Ms) G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Procurement Clerk 1', order: 3 }
        ];
      } else if (sheetType === 'material_1' || sheetType === 'circuit_breakers' || sheetType === 'bolts_nuts' || sheetType === 'materials_supply') {
        committee = [
          { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
        ];
      } else if (sheetType === 'lot_wise_bids') {
        committee = [
          { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
        ];
      } else {
        committee = [
          { name: 'Ms.(Eng.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
          { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Ass.(Exp.)', order: 2 },
          { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro.Clerk 1', order: 3 }
        ];
      }
    }
  }

  // TEC fallback committee reference so frontend can provide "Copy from TEC Committee" button
  const tecCommitteeFallback = [];
  if (tender.tec_chairman) {
    tecCommitteeFallback.push({
      name: tender.tec_chairman,
      designation: await lookupStaffDesignation(tender.tec_chairman),
      order: 1
    });
  }
  if (tender.tec_member1) {
    tecCommitteeFallback.push({
      name: tender.tec_member1,
      designation: await lookupStaffDesignation(tender.tec_member1),
      order: 2
    });
  }
  if (tender.tec_member2) {
    tecCommitteeFallback.push({
      name: tender.tec_member2,
      designation: await lookupStaffDesignation(tender.tec_member2),
      order: 3
    });
  }
  if (tender.tec_member3) {
    tecCommitteeFallback.push({
      name: tender.tec_member3,
      designation: await lookupStaffDesignation(tender.tec_member3),
      order: 4
    });
  }

  const tableColumns = saved?.table_columns && saved.table_columns.length >= 2
    ? saved.table_columns
    : templateConfig.defaultColumns || openingConfig.defaultColumns;

  const rowCount = saved?.row_count !== undefined && saved?.row_count !== null
    ? saved.row_count
    : templateConfig.defaultRowCount || 3;

  const lotCount = saved?.lot_count !== undefined && saved?.lot_count !== null
    ? saved.lot_count
    : templateConfig.defaultLotCount || 6;

  const orientation = 'landscape';
  const openingTime = saved?.opening_time || templateConfig.defaultOpeningTime || openingConfig.defaultOpeningTime;

  // Bidder data source: prefer saved opening sheet bidders; fall back to tender.bidders or tender.opening_sheet_data.bidders
  let bidders = [];
  if (saved && Array.isArray(saved.bidders) && saved.bidders.length > 0) {
    bidders = saved.bidders;
  } else if (Array.isArray(tender.bidders) && tender.bidders.length > 0) {
    bidders = tender.bidders;
  } else if (tender.opening_sheet_data && Array.isArray(tender.opening_sheet_data.bidders) && tender.opening_sheet_data.bidders.length > 0) {
    bidders = tender.opening_sheet_data.bidders;
  }

  const bidSecurityAmount = saved?.bid_security_amount || templateConfig.defaultBidSecurityAmount || '5,000/-';
  const footerText = saved?.footer_text || templateConfig.defaultFooterText || 'WPSII';
  const descriptionRowA = saved?.description_row_a || templateConfig.defaultDescriptionRowA || 'Per Person per 12 hr. shift Without firearms';
  const descriptionRowB = saved?.description_row_b || templateConfig.defaultDescriptionRowB || 'Total amount for 366 days & 4 Units(Excluding Taxes)';
  const locationRows = (saved?.location_rows && saved.location_rows.length > 0)
    ? saved.location_rows.map(r => ({
        name: r.name || '',
        janitors: r.janitors || '',
        supervisors: r.supervisors || '',
        daysPerMonth: r.days_per_month || '26'
      }))
    : (templateConfig.defaultLocationRows ? templateConfig.defaultLocationRows.map(r => ({
        name: r.name,
        janitors: r.janitors,
        supervisors: r.supervisors,
        daysPerMonth: r.daysPerMonth
      })) : []);
  const totalRowLabel = saved?.total_row_label || templateConfig.defaultTotalRowLabel || '';
  const companyHeading = saved?.company_heading && saved.company_heading.trim()
    ? saved.company_heading.trim()
    : (templateConfig.defaultCompanyHeading || templateConfig.companyHeading || '');

  // Items for Materials Supply / Poles Supply: from saved items, tender.items, or MaterialRecords
  let items = [];
  if (saved?.items && Array.isArray(saved.items) && saved.items.length > 0) {
    items = saved.items.map(it => ({
      plCode: it.plCode || '',
      plCodeDisplay: it.plCode ? formatPlCodeDisplay(it.plCode) : '',
      description: it.description || '',
      qty: String(it.qty || ''),
      unit: it.unit || 'Nos'
    }));
  } else if (Array.isArray(tender.items) && tender.items.length > 0) {
    items = tender.items.map(it => {
      const codeDisplay = it.plCode ? formatPlCodeDisplay(it.plCode) : '';
      const desc = (it.description || '').trim();
      return {
        plCode: it.plCode || '',
        plCodeDisplay: codeDisplay,
        description: sheetType === 'bolts_nuts' || sheetType === 'it_related_items'
          ? (desc || codeDisplay)
          : (codeDisplay && desc ? `${codeDisplay} - ${desc}` : (desc || codeDisplay)),
        qty: it.quantity !== undefined && it.quantity !== null ? String(it.quantity) : '',
        unit: it.unit || 'Nos'
      };
    });
  } else {
    const tenderMaterials = await MaterialRecord.find({ record_id: tender._id }).sort({ createdAt: 1 });
    if (tenderMaterials.length > 0) {
      items = tenderMaterials.map(m => ({
        description: m.description || '',
        qty: String(m.quantity || ''),
        unit: m.unit || 'Nos'
      }));
    } else if (sheetType === 'bolts_nuts') {
      items = [
        {
          description: (tender.description || '').trim() || 'Bolts & Nuts Item',
          qty: '',
          unit: 'Nos'
        }
      ];
    } else if (templateConfig.defaultItems) {
      items = templateConfig.defaultItems.map(it => ({
        description: it.description,
        qty: it.qty,
        unit: it.unit
      }));
    }
  }

  // Unified sheet description from tender.description + prefix (no per-template hardcoded defaults)
  const defaultSheetDescription = openingConfig.buildSheetDescription(tender.description || '');

  // tender.tender_number and tender.description are authoritative unless manually overridden
  let effectiveTenderNumber = (tender.tender_number && !tender.tender_number.startsWith('DRAFT-'))
    ? tender.tender_number.trim()
    : '';

  if (!effectiveTenderNumber && tender.tender_seq && String(tender.tender_seq).trim()) {
    const tType = tender.tender_type || 'T';
    const tYear = tender.tender_year || new Date().getFullYear();
    effectiveTenderNumber = `WPSII/${tType}/${tYear}/${String(tender.tender_seq).trim()}`;
    tender.tender_number = effectiveTenderNumber;
    await tender.save().catch(() => {});
  }

  if (saved) {
    const overridden = saved.overridden_fields || [];
    let sheetDirty = false;
    if (effectiveTenderNumber && (!overridden.includes('tender_number') || !saved.tender_number || saved.tender_number.startsWith('DRAFT-'))) {
      if (saved.tender_number !== effectiveTenderNumber) {
        saved.tender_number = effectiveTenderNumber;
        sheetDirty = true;
      }
    }

    const storedDesc = (saved.sheet_description || saved.tender_description || '').trim();
    const isDescOverridden = overridden.includes('tender_description') && storedDesc && !openingConfig.isLegacyTemplateDefaultDescription(storedDesc);
    if (!isDescOverridden) {
      if (saved.sheet_description !== defaultSheetDescription || saved.tender_description !== defaultSheetDescription) {
        saved.sheet_description = defaultSheetDescription;
        saved.tender_description = defaultSheetDescription;
        sheetDirty = true;
      }
    }
    if (sheetDirty) {
      await saved.save().catch(() => {});
    }
  }

  const savedTenderNumber = effectiveTenderNumber ||
    ((saved?.tender_number && saved.tender_number.trim() && !saved.tender_number.startsWith('DRAFT-'))
      ? saved.tender_number.trim()
      : (tender.tender_number || ''));

  const overriddenList = saved?.overridden_fields || [];
  const storedSheetDesc = (saved?.sheet_description || saved?.tender_description || '').trim();
  const isSheetDescOverridden = Boolean(
    saved &&
    overriddenList.includes('tender_description') &&
    storedSheetDesc &&
    !openingConfig.isLegacyTemplateDefaultDescription(storedSheetDesc)
  );
  const effectiveSheetDescription = isSheetDescOverridden ? storedSheetDesc : defaultSheetDescription;

  let finalBidders = Array.isArray(bidders)
    ? bidders.map((b) => {
        if (!b || typeof b !== 'object' || Array.isArray(b)) return b;
        const rawDup = b.duplicateReceived ?? b.duplicate ?? b.values?.duplicateReceived ?? b.values?.duplicate;
        if (rawDup === undefined) return b;
        const normDup = normalizeDuplicateValue(rawDup);
        return {
          ...b,
          duplicateReceived: normDup,
          duplicate: normDup,
          ...(b.values && typeof b.values === 'object'
            ? {
                values: {
                  ...b.values,
                  ...(b.values.duplicateReceived !== undefined ? { duplicateReceived: normDup } : {}),
                  ...(b.values.duplicate !== undefined ? { duplicate: normDup } : {})
                }
              }
            : {})
        };
      })
    : [];

  if (sheetType === 'it_related_items') {
    const firstTenderDesc = Array.isArray(tender.items) && tender.items[0]?.description
      ? String(tender.items[0].description).trim()
      : '';
    const defaultItItem = (saved && Array.isArray(items) && items[0])
      ? items[0]
      : { description: firstTenderDesc, qty: '', unit: 'Nos' };
    finalBidders = finalBidders.map((b, idx) =>
      openingConfig.migrateLegacyItBidder(b, defaultItItem, idx)
    );
  }

  return {
    tenderId: tender._id.toString(),
    tenderNumber: savedTenderNumber,
    tenderDescription: effectiveSheetDescription,
    sheetDescription: effectiveSheetDescription,
    defaultSheetDescription: defaultSheetDescription,
    spacedTenderNumber: formatSpacedTenderNumber(savedTenderNumber),
    sheetType: sheetType,
    bidSecurityAmount: bidSecurityAmount,
    footerText: footerText,
    descriptionRowA: descriptionRowA,
    descriptionRowB: descriptionRowB,
    items: items,
    locationRows: locationRows,
    totalRowLabel: totalRowLabel,
    companyHeading: companyHeading,
    openingDate: openingDate,
    openingDateFormatted: formatDotDate(openingDate),
    openingTime: openingTime,
    tableColumns: tableColumns,
    rowCount: rowCount,
    lotCount: lotCount,
    orientation: orientation,
    committee: committee,
    tecCommitteeFallback: tecCommitteeFallback,
    bidders: finalBidders,
    ...(() => {
      const civilNorm = validateAndNormalizeCivilItems({
        civilBillItems: saved?.civil_bill_items,
        billItems: saved?.bill_items,
        defaultItems: templateConfig.defaultBillItems || []
      });
      return {
        civilBillItems: civilNorm.fullItems,
        billItems: civilNorm.plainBillItems
      };
    })(),
    civilBiddersPerPage: saved?.civil_bidders_per_page || templateConfig.defaultBiddersPerPage || 6,
    civilFirstBidderNo: saved?.civil_first_bidder_no || templateConfig.defaultFirstBidderNo || 1,
    civilRemarksHeight: saved?.civil_remarks_height || templateConfig.defaultRemarksHeight || 'normal',
    civilShowBidBond: saved?.civil_show_bid_bond !== undefined ? Boolean(saved.civil_show_bid_bond) : true,
    civilShowDuplicate: saved?.civil_show_duplicate !== undefined ? Boolean(saved.civil_show_duplicate) : true,
    civilShowRemarks: saved?.civil_show_remarks !== undefined ? Boolean(saved.civil_show_remarks) : true,
    prices: saved?.prices && typeof saved.prices === 'object' ? saved.prices : {},
    mergeSecurityColumns: Boolean(saved?.merge_security_columns),
    showPlCode: Boolean(saved?.show_pl_code),
    boltsConfig: saved?.bolts_config || null,
    itConfig: saved?.it_config || null,
    canteenShowTotalRow: Boolean(saved?.canteen_show_total_row),
    canteenShowApplicantNamesInHeader: Boolean(saved?.canteen_show_applicant_names_in_header),
    canteen: saved?.canteen || (sheetType === 'canteen_services' ? {
      tenderNo: savedTenderNumber,
      tenderNoSource: Array.isArray(saved?.overridden_fields) && saved.overridden_fields.includes('tender_number') ? 'manual' : 'auto',
      description: effectiveSheetDescription,
      openingDate: openingDate && !isNaN(new Date(openingDate).getTime()) ? new Date(openingDate).toISOString().slice(0, 10) : '',
      openingTime: openingTime || '10.00 A.M.',
      applicants: finalBidders.map((b, idx) => ({
        id: String(b.id || b.bidderId || `b_${idx}`),
        supplierId: b.supplierId || (b.bidderId && !String(b.bidderId).startsWith('b_') ? String(b.bidderId) : null),
        name: b.applicantName || b.name || '',
        address: b.applicantAddress || b.address || ''
      }))
    } : null),
    generatedBy: saved?.generated_by || '',
    generatedAt: saved?.generated_at || null,
    overriddenFields: saved?.overridden_fields || [],
    lastSyncedValues: saved?.last_synced_values || {
      tenderNumber: tender.tender_number || '',
      tenderDescription: tender.description || '',
      openingDate: tender.bid_open_date || null,
      sheetType: sheetType
    },
    tenderDetails: {
      tenderNumber: tender.tender_number || '',
      description: tender.description || '',
      bidOpenDate: tender.bid_open_date || null,
      category: tender.category || '',
      openingSheetType: tender.opening_sheet_type || '',
      bidders: Array.isArray(tender.bidders) ? tender.bidders : [],
      items: Array.isArray(tender.items) ? tender.items : []
    },
    isSaved: Boolean(saved)
  };
}

/**
 * GET /api/tenders/:id/opening-sheet
 */
exports.getOpeningSheet = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const data = await getMergedOpeningSheetData(id);
    if (!data) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    return res.json(data);
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/tenders/:id/opening-sheet
 */
exports.saveOpeningSheet = async (req, res, next) => {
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
      sheetType = 'building_rental',
      bidSecurityAmount,
      footerText,
      descriptionRowA,
      descriptionRowB,
      items,
      locationRows,
      totalRowLabel,
      companyHeading,
      sheetDescription,
      openingDate,
      openingTime,
      tableColumns,
      rowCount,
      lotCount,
      committee,
      bidders,
      overriddenFields,
      civilBillItems,
      billItems,
      civilBiddersPerPage,
      civilFirstBidderNo,
      civilRemarksHeight,
      civilShowBidBond,
      civilShowDuplicate,
      civilShowRemarks,
      prices,
      mergeSecurityColumns,
      showPlCode,
      boltsConfig,
      itConfig,
      canteenShowTotalRow,
      canteenShowApplicantNamesInHeader,
      canteen
    } = req.body;

    // 1. Sheet Type validation
    const allowedTypes = openingConfig.ALL_SHEET_TYPES || Object.keys(openingConfig.TEMPLATES);
    const normalizedInputType = sheetType ? openingConfig.normalizeSheetType(sheetType) : '';
    if (normalizedInputType && !allowedTypes.includes(normalizedInputType)) {
      return res.status(400).json({ message: `Unknown sheet type: ${sheetType}` });
    }
    const validSheetType = normalizedInputType || 'building_rental';

    const tplConfig = openingConfig.TEMPLATES[validSheetType] || openingConfig.TEMPLATES.building_rental;

    // 2. Date validation
    let parsedOpeningDate = openingDate ? new Date(openingDate) : null;
    if (openingDate && isNaN(parsedOpeningDate.getTime())) {
      return res.status(400).json({ message: 'Invalid Opening Date format.' });
    }

    // 3. Row count validation (1-6 for janitorial, 1-8 for security, 1-10 for vehicle/lot_wise, 1-12 for building)
    const maxRows = tplConfig.maxRowCount || 12;
    const minRows = tplConfig.minRowCount || 1;
    let parsedRowCount = parseInt(rowCount, 10);
    // If rowCount not provided but bidders array exists, derive rowCount from bidders count
    if (isNaN(parsedRowCount) && Array.isArray(bidders)) {
      parsedRowCount = Math.max(minRows, Math.min(maxRows, bidders.length));
    }
    if (isNaN(parsedRowCount) || parsedRowCount < minRows || parsedRowCount > maxRows) {
      const unit = ['security_services', 'janitorial_services', 'canteen_services', 'material_1', 'material_2', 'materials_supply', 'circuit_breakers', 'bolts_nuts', 'lot_wise_bids'].includes(validSheetType) ? 'blocks' : 'rows';
      return res.status(400).json({
        message: `Number of bidder ${unit} must be between ${minRows} and ${maxRows}.`
      });
    }

    // Lot count validation for lot_wise_bids
    let parsedLotCount = 6;
    if (validSheetType === 'lot_wise_bids') {
      const minLots = tplConfig.minLotCount || 1;
      const maxLots = tplConfig.maxLotCount || 20;
      parsedLotCount = parseInt(lotCount, 10);
      if (isNaN(parsedLotCount) || parsedLotCount < minLots || parsedLotCount > maxLots) {
        return res.status(400).json({
          message: `Number of lots must be between ${minLots} and ${maxLots}.`
        });
      }
    }

    // 4. Table columns validation (for Building Rental only; Vehicle, Security and Janitorial are fixed)
    let cleanedColumns = tplConfig.defaultColumns || openingConfig.defaultColumns;
    if (validSheetType === 'building_rental') {
      if (!Array.isArray(tableColumns) || tableColumns.length < openingConfig.minColumns || tableColumns.length > openingConfig.maxColumns) {
        return res.status(400).json({
          message: `Table columns must be between ${openingConfig.minColumns} and ${openingConfig.maxColumns}.`
        });
      }
      cleanedColumns = tableColumns.map(c => String(c || '').trim()).filter(Boolean);
      if (cleanedColumns.length !== tableColumns.length) {
        return res.status(400).json({ message: 'Column titles cannot be empty.' });
      }
    }

    // 5. Committee validation (1-5 rows with non-empty names)
    if (!Array.isArray(committee) || committee.length < openingConfig.minCommitteeRows || committee.length > openingConfig.maxCommitteeRows) {
      return res.status(400).json({
        message: `Committee must have between ${openingConfig.minCommitteeRows} and ${openingConfig.maxCommitteeRows} members.`
      });
    }

    const cleanedCommittee = [];
    for (let i = 0; i < committee.length; i++) {
      const m = committee[i];
      const name = String(m?.name || '').trim();
      const designation = String(m?.designation || '').trim();
      if (!name) {
        return res.status(400).json({
          message: `Committee member #${i + 1} name cannot be empty.`
        });
      }
      cleanedCommittee.push({
        name,
        designation,
        order: i + 1
      });
    }

    // Cleaned items if materials_supply
    let cleanedItems = [];
    if (Array.isArray(items) && items.length > 0) {
      cleanedItems = items.map(it => ({
        ...(it?.plCode ? { plCode: String(it.plCode).trim() } : {}),
        description: String(it?.description || '').trim(),
        qty: String(it?.qty || '').trim(),
        unit: String(it?.unit || 'Nos').trim()
      }));
    } else if (tplConfig.defaultItems) {
      cleanedItems = tplConfig.defaultItems.map(it => ({
        description: it.description,
        qty: it.qty,
        unit: it.unit
      }));
    }

    // Cleaned location rows if janitorial_services
    let cleanedLocationRows = [];
    if (Array.isArray(locationRows) && locationRows.length > 0) {
      cleanedLocationRows = locationRows.map(r => ({
        name: String(r?.name || '').trim(),
        janitors: String(r?.janitors || '').trim(),
        supervisors: String(r?.supervisors || '').trim(),
        days_per_month: String(r?.daysPerMonth || r?.days_per_month || '26').trim()
      }));
    } else if (tplConfig.defaultLocationRows) {
      cleanedLocationRows = tplConfig.defaultLocationRows.map(r => ({
        name: r.name,
        janitors: r.janitors,
        supervisors: r.supervisors,
        days_per_month: r.daysPerMonth
      }));
    }

    const validOpeningTime = String(openingTime || openingConfig.defaultOpeningTime).trim();
    const validBidSecurity = String(bidSecurityAmount || tplConfig.defaultBidSecurityAmount || '5,000/-').trim();
    const validFooterText = String(footerText || tplConfig.defaultFooterText || 'WPSII').trim();
    const validDescA = String(descriptionRowA || tplConfig.defaultDescriptionRowA || 'Per Person per 12 hr. shift Without firearms').trim();
    const validDescB = String(descriptionRowB || tplConfig.defaultDescriptionRowB || 'Total amount for 366 days & 4 Units(Excluding Taxes)').trim();
    const validTotalRowLabel = String(totalRowLabel || tplConfig.defaultTotalRowLabel || '').trim();
    const validCompanyHeading = String(companyHeading || tplConfig.defaultCompanyHeading || tplConfig.companyHeading || '').trim();
    const validSheetDescription = sheetDescription !== undefined && sheetDescription !== null ? String(sheetDescription).trim() : '';

    const existingSheet = await TenderOpeningSheet.findOne({ tender_id: tender._id });
    const rawTenderNumber = req.body.tenderNumber !== undefined ? String(req.body.tenderNumber).trim() : '';
    const validTenderNumber = (tender.tender_number && !tender.tender_number.startsWith('DRAFT-'))
      ? tender.tender_number.trim()
      : (rawTenderNumber || existingSheet?.tender_number || tender.tender_number || '');

    // If tender had a DRAFT- number but a real tender number is provided now, update the tender record too
    if (rawTenderNumber && !rawTenderNumber.startsWith('DRAFT-') && tender.tender_number && tender.tender_number.startsWith('DRAFT-')) {
      tender.tender_number = rawTenderNumber;
      await tender.save();
    }

    const rawTenderDescription = req.body.tenderDescription !== undefined ? String(req.body.tenderDescription).trim() : '';
    const validTenderDescription = (tender.description && tender.description.trim())
      ? tender.description.trim()
      : (rawTenderDescription || existingSheet?.tender_description || tender.description || '');

    const existingBidders = Array.isArray(existingSheet?.bidders) ? existingSheet.bidders : [];
    const validatedBidders = [];
    if (Array.isArray(bidders)) {
      for (let i = 0; i < bidders.length; i++) {
        const b = bidders[i];
        if (!b || typeof b !== 'object' || Array.isArray(b)) {
          validatedBidders.push(b);
          continue;
        }
        const rawDup = b.duplicateReceived ?? b.duplicate ?? b.values?.duplicateReceived ?? b.values?.duplicate;
        if (rawDup === undefined) {
          validatedBidders.push(b);
          continue;
        }
        const normDup = normalizeDuplicateValue(rawDup);
        if (!isStandardDuplicateValue(normDup)) {
          const prevMatch = existingBidders.find((eb, idx) =>
            (b.id && (eb?.id === b.id || eb?.bidderId === b.id)) || idx === i
          );
          const prevDup = prevMatch
            ? normalizeDuplicateValue(prevMatch.duplicateReceived ?? prevMatch.duplicate ?? prevMatch.values?.duplicateReceived ?? prevMatch.values?.duplicate)
            : '';
          if (prevDup !== normDup) {
            return res.status(400).json({
              message: `Bidder #${i + 1}: Duplicate / Duplicate Received must be "Yes", "No", or empty.`
            });
          }
        }
        validatedBidders.push({
          ...b,
          duplicateReceived: normDup,
          duplicate: normDup,
          ...(b.values && typeof b.values === 'object'
            ? {
                values: {
                  ...b.values,
                  ...(b.values.duplicateReceived !== undefined ? { duplicateReceived: normDup } : {}),
                  ...(b.values.duplicate !== undefined ? { duplicate: normDup } : {})
                }
              }
            : {})
        });
      }
    }

    if (validSheetType === 'it_related_items') {
      const firstTenderDesc = Array.isArray(tender.items) && tender.items[0]?.description
        ? String(tender.items[0].description).trim()
        : '';
      const defaultItItem = { description: firstTenderDesc, qty: '', unit: 'Nos' };
      for (let i = 0; i < validatedBidders.length; i++) {
        validatedBidders[i] = openingConfig.migrateLegacyItBidder(validatedBidders[i], defaultItItem, i);
      }
      const itErr = openingConfig.validateItBidderItems(validatedBidders);
      if (itErr) {
        return res.status(400).json({ message: itErr });
      }
    }

    let normalizedCivilFull = null;
    let normalizedCivilPlain = null;
    if (
      validSheetType === 'civil_boq_numbered' ||
      validSheetType === 'civil_boq_named' ||
      Array.isArray(civilBillItems) ||
      Array.isArray(billItems)
    ) {
      const civilResult = validateAndNormalizeCivilItems({
        civilBillItems,
        billItems,
        defaultItems: tplConfig.defaultBillItems || []
      });
      if (civilResult.error) {
        return res.status(400).json({ message: civilResult.error });
      }
      normalizedCivilFull = civilResult.fullItems;
      normalizedCivilPlain = civilResult.plainBillItems;
    }

    const updateDoc = {
      tender_id: tender._id,
      tender_number: validTenderNumber,
      tender_description: validTenderDescription,
      sheet_type: validSheetType,
      bid_security_amount: validBidSecurity,
      footer_text: validFooterText,
      description_row_a: validDescA,
      description_row_b: validDescB,
      items: cleanedItems,
      location_rows: cleanedLocationRows,
      total_row_label: validTotalRowLabel,
      company_heading: validCompanyHeading,
      sheet_description: validSheetDescription,
      opening_date: parsedOpeningDate,
      opening_time: validOpeningTime,
      table_columns: cleanedColumns,
      row_count: parsedRowCount,
      lot_count: parsedLotCount,
      orientation: 'landscape',
      committee: cleanedCommittee,
      bidders: validatedBidders,
      overridden_fields: Array.isArray(overriddenFields) ? overriddenFields : [],
      ...(normalizedCivilFull ? { civil_bill_items: normalizedCivilFull, bill_items: normalizedCivilPlain } : {}),
      ...(civilBiddersPerPage !== undefined ? { civil_bidders_per_page: Math.max(1, Math.min(8, parseInt(civilBiddersPerPage, 10) || (tplConfig.defaultBiddersPerPage || 6))) } : {}),
      ...(civilFirstBidderNo !== undefined ? { civil_first_bidder_no: Math.max(1, parseInt(civilFirstBidderNo, 10) || 1) } : {}),
      ...(civilRemarksHeight !== undefined ? { civil_remarks_height: civilRemarksHeight === 'tall' ? 'tall' : 'normal' } : {}),
      ...(civilShowBidBond !== undefined ? { civil_show_bid_bond: Boolean(civilShowBidBond) } : {}),
      ...(civilShowDuplicate !== undefined ? { civil_show_duplicate: Boolean(civilShowDuplicate) } : {}),
      ...(civilShowRemarks !== undefined ? { civil_show_remarks: Boolean(civilShowRemarks) } : {}),
      ...(prices !== undefined && prices && typeof prices === 'object' ? { prices } : {}),
      ...(mergeSecurityColumns !== undefined ? { merge_security_columns: Boolean(mergeSecurityColumns) } : {}),
      ...(showPlCode !== undefined ? { show_pl_code: Boolean(showPlCode) } : {}),
      ...(boltsConfig !== undefined && boltsConfig && typeof boltsConfig === 'object' ? { bolts_config: boltsConfig } : {}),
      ...(itConfig !== undefined && itConfig && typeof itConfig === 'object' ? { it_config: itConfig } : {}),
      ...(canteenShowTotalRow !== undefined ? { canteen_show_total_row: Boolean(canteenShowTotalRow) } : {}),
      ...(canteenShowApplicantNamesInHeader !== undefined ? { canteen_show_applicant_names_in_header: Boolean(canteenShowApplicantNamesInHeader) } : {}),
      ...(canteen !== undefined && canteen && typeof canteen === 'object' ? { canteen } : {}),
      last_synced_values: {
        tender_number: tender.tender_number || '',
        tender_description: tender.description || '',
        opening_date: tender.bid_open_date || null,
        sheet_type: validSheetType
      },
      updated_by: req.user?._id || null,
      generated_by: req.user?.email || req.user?.name || 'Clerk 1',
      generated_at: new Date()
    };

    await TenderOpeningSheet.findOneAndUpdate(
      { tender_id: tender._id },
      { $set: updateDoc },
      { new: true, upsert: true }
    );

    // Keep tender.bidders and tender.opening_sheet_data.bidders synchronized so there are no disconnected copies
    if (Array.isArray(bidders)) {
      tender.bidders = bidders;
      if (!tender.opening_sheet_data) {
        tender.opening_sheet_data = {};
      }
      tender.opening_sheet_data.bidders = bidders;
      tender.markModified('bidders');
      tender.markModified('opening_sheet_data');
      await tender.save().catch(err => console.error('Error syncing tender bidders:', err.message));
    }

    // Audit log entry
    await AuditLog.create({
      user: req.user?.name || req.user?.email || 'System',
      type: 'save',
      message: `Saved Tender Opening Sheet (${validSheetType}) for Tender ${tender.tender_number}`
    }, req).catch(err => console.error('AuditLog error:', err.message));

    const merged = await getMergedOpeningSheetData(tender._id);
    const bidBondSync = await syncBidBondToTender({
      tenderId: tender._id,
      bidders: merged?.bidders || req.body?.bidders || [],
      user: req.user,
      ip: req.ip,
    }).catch((err) => {
      console.error('[saveOpeningSheet] bidBondSync error:', err.message);
      return { synced: false };
    });

    return res.json({
      message: 'Tender Opening Sheet saved successfully.',
      data: merged,
      bidBondSync,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Prepares merged data for opening sheet from DB or overrides from client request body
 */
function buildOpeningSheetDataFromInput(baseData, input = {}) {
  const normalizedType = input.sheetType
    ? openingConfig.normalizeSheetType(input.sheetType)
    : openingConfig.normalizeSheetType(baseData.sheetType);
  const tplConfig = openingConfig.TEMPLATES[normalizedType] || openingConfig.TEMPLATES.building_rental;
  const sheetType = normalizedType || baseData.sheetType;

  const validOpeningDate = input.openingDate !== undefined ? (input.openingDate ? new Date(input.openingDate) : null) : baseData.openingDate;

  const finalTenderNumber = input.tenderNumber !== undefined && String(input.tenderNumber).trim()
    ? String(input.tenderNumber).trim()
    : baseData.tenderNumber;
  const finalTenderDescription = input.tenderDescription !== undefined && String(input.tenderDescription).trim()
    ? String(input.tenderDescription).trim()
    : baseData.tenderDescription;

  const finalSheetDescription = input.sheetDescription !== undefined
    ? String(input.sheetDescription).trim()
    : (input.tenderDescription !== undefined
      ? String(input.tenderDescription).trim()
      : (baseData.sheetDescription || baseData.tenderDescription));

  return {
    ...baseData,
    tenderNumber: finalTenderNumber,
    tenderDescription: finalSheetDescription,
    spacedTenderNumber: formatSpacedTenderNumber(finalTenderNumber),
    sheetType: sheetType,
    bidSecurityAmount: input.bidSecurityAmount !== undefined ? String(input.bidSecurityAmount).trim() : baseData.bidSecurityAmount,
    companyHeading: input.companyHeading !== undefined ? String(input.companyHeading).trim() : baseData.companyHeading,
    sheetDescription: finalSheetDescription,
    footerText: input.footerText !== undefined ? String(input.footerText).trim() : baseData.footerText,
    descriptionRowA: input.descriptionRowA !== undefined ? String(input.descriptionRowA).trim() : baseData.descriptionRowA,
    descriptionRowB: input.descriptionRowB !== undefined ? String(input.descriptionRowB).trim() : baseData.descriptionRowB,
    totalRowLabel: input.totalRowLabel !== undefined ? String(input.totalRowLabel).trim() : baseData.totalRowLabel,
    openingTime: input.openingTime !== undefined ? String(input.openingTime).trim() : baseData.openingTime,
    openingDate: validOpeningDate,
    openingDateFormatted: formatDotDate(validOpeningDate),
    rowCount: input.rowCount !== undefined
      ? parseInt(input.rowCount, 10)
      : (Array.isArray(input.bidders) && input.bidders.length > 0 ? input.bidders.length : baseData.rowCount),
    lotCount: input.lotCount !== undefined ? parseInt(input.lotCount, 10) : (baseData.lotCount || 6),
    tableColumns: Array.isArray(input.tableColumns) && input.tableColumns.length >= 2 ? input.tableColumns : baseData.tableColumns,
    committee: Array.isArray(input.committee) && input.committee.length > 0 ? input.committee : baseData.committee,
    bidders: Array.isArray(input.bidders) ? input.bidders : baseData.bidders,
    items: Array.isArray(input.items) && input.items.length > 0
      ? input.items.map(it => ({
          ...(it?.plCode ? { plCode: String(it.plCode).trim(), plCodeDisplay: formatPlCodeDisplay(it.plCode) } : {}),
          description: String(it.description || '').trim(),
          qty: String(it.qty || '').trim(),
          unit: String(it.unit || 'Nos').trim()
        }))
      : (baseData.items || (tplConfig.defaultItems ? tplConfig.defaultItems.map(it => ({ ...it })) : [])),
    locationRows: Array.isArray(input.locationRows) && input.locationRows.length > 0
      ? input.locationRows.map(r => ({
          name: String(r.name || '').trim(),
          janitors: String(r.janitors || '').trim(),
          supervisors: String(r.supervisors || '').trim(),
          daysPerMonth: String(r.daysPerMonth || r.days_per_month || '26').trim()
        }))
      : (baseData.locationRows || []),
    civilBillItems: (() => {
      const civilNorm = validateAndNormalizeCivilItems({
        civilBillItems: Array.isArray(input.civilBillItems) && input.civilBillItems.length > 0
          ? input.civilBillItems
          : baseData.civilBillItems,
        billItems: Array.isArray(input.billItems) && input.billItems.length > 0
          ? input.billItems
          : baseData.billItems,
        defaultItems: tplConfig.defaultBillItems || []
      });
      return civilNorm.fullItems;
    })(),
    civilBiddersPerPage: input.civilBiddersPerPage !== undefined
      ? Math.max(1, Math.min(8, parseInt(input.civilBiddersPerPage, 10) || (tplConfig.defaultBiddersPerPage || 6)))
      : (baseData.civilBiddersPerPage || tplConfig.defaultBiddersPerPage || 6),
    civilFirstBidderNo: input.civilFirstBidderNo !== undefined
      ? Math.max(1, parseInt(input.civilFirstBidderNo, 10) || 1)
      : (baseData.civilFirstBidderNo || 1),
    civilRemarksHeight: input.civilRemarksHeight !== undefined
      ? (input.civilRemarksHeight === 'tall' ? 'tall' : 'normal')
      : (baseData.civilRemarksHeight || tplConfig.defaultRemarksHeight || 'normal'),
    civilShowBidBond: input.civilShowBidBond !== undefined ? Boolean(input.civilShowBidBond) : (baseData.civilShowBidBond !== undefined ? baseData.civilShowBidBond : true),
    civilShowDuplicate: input.civilShowDuplicate !== undefined ? Boolean(input.civilShowDuplicate) : (baseData.civilShowDuplicate !== undefined ? baseData.civilShowDuplicate : true),
    civilShowRemarks: input.civilShowRemarks !== undefined ? Boolean(input.civilShowRemarks) : (baseData.civilShowRemarks !== undefined ? baseData.civilShowRemarks : true),

// Bid Summary settings
    civilFormOfBidPageNo: input.civilFormOfBidPageNo !== undefined ? String(input.civilFormOfBidPageNo).trim() : (baseData.civilFormOfBidPageNo || ''),
    civilVatPct: input.civilVatPct !== undefined && input.civilVatPct !== '' ? Number(input.civilVatPct) : (baseData.civilVatPct !== undefined ? baseData.civilVatPct : 18),
    civilShowDiscount: input.civilShowDiscount !== undefined ? Boolean(input.civilShowDiscount) : (baseData.civilShowDiscount !== undefined ? baseData.civilShowDiscount : true),
    civilShowProvisional: input.civilShowProvisional !== undefined ? Boolean(input.civilShowProvisional) : (baseData.civilShowProvisional !== undefined ? baseData.civilShowProvisional : true),
    civilShowVat: input.civilShowVat !== undefined ? Boolean(input.civilShowVat) : (baseData.civilShowVat !== undefined ? baseData.civilShowVat : true),

    mergeSecurityColumns: input.mergeSecurityColumns !== undefined ? Boolean(input.mergeSecurityColumns) : Boolean(baseData.mergeSecurityColumns),
    showPlCode: input.showPlCode !== undefined ? Boolean(input.showPlCode) : Boolean(baseData.showPlCode),
    boltsConfig: input.boltsConfig !== undefined && input.boltsConfig && typeof input.boltsConfig === 'object' ? input.boltsConfig : (baseData.boltsConfig || null),
    itConfig: input.itConfig !== undefined && input.itConfig && typeof input.itConfig === 'object' ? input.itConfig : (baseData.itConfig || null),
    measuredLayout: input.measuredLayout && typeof input.measuredLayout === 'object' ? input.measuredLayout : (baseData.measuredLayout || null),
    canteenShowApplicantNamesInHeader: input.canteenShowApplicantNamesInHeader !== undefined ? Boolean(input.canteenShowApplicantNamesInHeader) : Boolean(baseData.canteenShowApplicantNamesInHeader),
    canteenShowTotalRow: input.canteenShowTotalRow !== undefined ? Boolean(input.canteenShowTotalRow) : Boolean(baseData.canteenShowTotalRow),
    prices: input.prices !== undefined && input.prices && typeof input.prices === 'object' ? input.prices : (baseData.prices || {}),
    canteen: input.canteen !== undefined && input.canteen && typeof input.canteen === 'object' ? input.canteen : (baseData.canteen || null)
  };
}

/**
 * GET /api/tenders/:id/opening-sheet/download?format=pdf|docx
 * POST /api/tenders/:id/opening-sheet/download?format=pdf|docx
 */
exports.downloadOpeningSheet = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = (req.query.format || req.body?.format || 'pdf').toLowerCase();

    if (!['pdf', 'docx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Allowed formats: pdf, docx' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    let sheetData = await getMergedOpeningSheetData(id);
    if (!sheetData) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    // Merge incoming query/body sheetType & overrides so download strictly matches currently selected template & form state
    const inputOverrides = { ...(req.query || {}), ...(req.body || {}) };
    if (inputOverrides.sheetType) {
      inputOverrides.sheetType = openingConfig.normalizeSheetType(inputOverrides.sheetType);
      const allowedSheetTypes = openingConfig.ALL_SHEET_TYPES || Object.keys(openingConfig.TEMPLATES);
      if (!allowedSheetTypes.includes(inputOverrides.sheetType)) {
        return res.status(400).json({ message: `Unknown sheet type: ${inputOverrides.sheetType}` });
      }
    }

    sheetData = buildOpeningSheetDataFromInput(sheetData, inputOverrides);

    const sanitizedTenderNum = (sheetData.tenderNumber || 'Tender').replace(/[\/\\:]/g, '-');
    const filename = `Opening_Sheet_${sanitizedTenderNum}.${format}`;

    // Audit log entry
    await AuditLog.create({
      user: req.user?.name || req.user?.email || 'System',
      type: 'download',
      message: `Downloaded Tender Opening Sheet (${sheetData.sheetType}) for Tender ${sheetData.tenderNumber} (${format.toUpperCase()})`
    }, req).catch(err => console.error('AuditLog error:', err.message));

    if (format === 'pdf') {
      const pdfBuffer = await generateOpeningSheetPdf(sheetData);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
      return res.end(pdfBuffer);
    } else {
      const docxBuffer = await generateOpeningSheetDocx(sheetData);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', docxBuffer.length);
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
      return res.end(docxBuffer);
    }
  } catch (err) {
    console.error('Download opening sheet error:', err);
    return res.status(500).json({
      message: err.message || 'Failed to generate opening sheet export.'
    });
  }
};

/**
 * POST /api/tenders/:id/opening-sheet/export-and-save
 * Generates official opening sheet (PDF/DOCX), saves versioned document in tender attachments,
 * and streams the file back to the clerk.
 */
exports.exportAndSaveOpeningSheet = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = (req.query.format || req.body?.format || 'pdf').toLowerCase();

    if (!['pdf', 'docx'].includes(format)) {
      return res.status(400).json({ message: 'Invalid format. Allowed formats: pdf, docx' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const record = await Record.findById(id);
    if (!record) {
      return res.status(404).json({ message: 'Tender record not found' });
    }

    let sheetData = await getMergedOpeningSheetData(id);
    if (!sheetData) {
      return res.status(404).json({ message: 'Tender not found' });
    }

    const inputOverrides = { ...(req.query || {}), ...(req.body || {}) };
    if (inputOverrides.sheetType) {
      inputOverrides.sheetType = openingConfig.normalizeSheetType(inputOverrides.sheetType);
      const allowedSheetTypes = openingConfig.ALL_SHEET_TYPES || Object.keys(openingConfig.TEMPLATES);
      if (!allowedSheetTypes.includes(inputOverrides.sheetType)) {
        return res.status(400).json({ message: `Unknown sheet type: ${inputOverrides.sheetType}` });
      }
    }

    sheetData = buildOpeningSheetDataFromInput(sheetData, inputOverrides);

    // Generate binary buffer
    const buffer = format === 'pdf'
      ? await generateOpeningSheetPdf(sheetData)
      : await generateOpeningSheetDocx(sheetData);

    const mimeType = format === 'pdf'
      ? 'application/pdf'
      : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    // Compute next version number for this sheet type on this tender
    const sanitizedTenderNum = (sheetData.tenderNumber || record.tender_number || 'Tender').replace(/[\/\\:\s]/g, '-');
    const typeLabel = (sheetData.sheetType || 'Opening_Sheet').replace(/[^a-zA-Z0-9_-]/g, '_');

    // Count existing opening sheet documents for this record to establish version N
    const existingDocs = await RecordDocument.find({
      record_id: record._id,
      file_name: new RegExp(`^Opening_Sheet_${typeLabel}_`, 'i')
    });
    const versionNum = existingDocs.length + 1;

    // File naming format: Opening_Sheet_<Type>_<tender-no-with-dashes>_v<N>.<ext>
    const finalFileName = `Opening_Sheet_${typeLabel}_${sanitizedTenderNum}_v${versionNum}.${format}`;

    // Storage path: uploads/tender-documents/<recordId>/
    const recordFolder = path.join(UPLOAD_ROOT, record._id.toString());
    await fs.mkdir(recordFolder, { recursive: true });

    const storageFilename = `${finalFileName.replace(/\.[^/.]+$/, '')}_${Date.now()}.${format}`;
    const absolutePath = path.join(recordFolder, storageFilename);

    await fs.writeFile(absolutePath, buffer);

    const relativePath = path
      .join('tender-documents', record._id.toString(), storageFilename)
      .replace(/\\/g, '/');

    // Create record document in system
    const savedDoc = await RecordDocument.create({
      record_id: record._id,
      file_name: finalFileName,
      file_path: relativePath,
      file_size: buffer.length,
      mime_type: mimeType,
      uploaded_at: new Date()
    });

    // Audit log
    await AuditLog.create({
      user: req.user?.name || req.user?.email || 'System',
      type: 'export',
      message: `Exported and saved Opening Sheet (${sheetData.sheetType}) v${versionNum} for Tender ${sheetData.tenderNumber}`
    }, req).catch(err => console.error('AuditLog error:', err.message));

    // Send file download with headers containing document metadata
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${finalFileName}"`);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('X-Document-Id', savedDoc._id.toString());
    res.setHeader('X-Document-Version', String(versionNum));
    res.setHeader('X-Document-Name', finalFileName);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Document-Id, X-Document-Version, X-Document-Name');
    return res.end(buffer);

  } catch (err) {
    console.error('Export and save opening sheet error:', err);
    return res.status(500).json({
      message: err.message || 'Failed to export and save opening sheet.'
    });
  }
};
