import { Record as TmsRecord } from './types';
import { isPlCodeRequired } from '../config/plCodeRule';
import { getBidderFormType, resolveBidderTenderType } from '../config/bidderFormType';
import { resolveBondTypeAndBank } from './bidSecurity';
import { normalizeIsoDate } from '../config/timeScheduleConfig';

export type PartStatus = 'completed' | 'in_progress' | 'not_filled';

export interface PartDetail {
  partNumber: number;
  ownerLabel: string;
  status: PartStatus;
  filledCount: number;
  requiredCount: number;
  missingFields: string[];
}

export interface RecordCompletion {
  part1: PartDetail;
  part2: PartDetail;
  part3: PartDetail;
  overall: {
    completedParts: number;
    totalParts: number;
    percentage: number;
    isFullyCompleted: boolean;
  };
}

export interface FieldDef {
  key: string;
  altKey: string;
  label: string;
  customCheck?: (rec: any) => boolean;
  isRequired?: (rec: any) => boolean;
}

const getScheduleRowDate = (rec: any, rowId: number): string | null => {
  if (!rec) return null;
  const ts = rec.timeSchedule || rec.time_schedule;
  if (!ts || typeof ts !== 'object') return null;
  if (Array.isArray(ts.activities)) {
    const act = ts.activities.find((a: any) => Number(a?.id) === rowId);
    if (act) return normalizeIsoDate(act.date !== undefined ? act.date : act.expectedDate);
  }
  if (Array.isArray(ts.steps)) {
    const step = ts.steps.find((s: any) => Number(s?.no) === rowId);
    if (step) return normalizeIsoDate(step.expectedDate !== undefined ? step.expectedDate : step.date);
  }
  return null;
};

export const isTimeScheduleRequired = (rec: any): boolean => {
  if (!rec) return true;
  if (!rec._id && !rec.id) return true;
  if (rec.isDraft === true || rec.is_draft === true) return true;
  const stage = rec.workflowStage || rec.workflow_stage || '';
  if (!stage || stage === 'clerk1_pending') return true;
  const ts = rec.timeSchedule || rec.time_schedule;
  if (ts && (ts.schemaVersion === 2 || (Array.isArray(ts.activities) && ts.activities.length > 0))) {
    return true;
  }
  return false;
};

const checkValidityRange = (
  rec: any,
  valKey: 'bidValidity' | 'bidSecurityValidity',
  fromKey: string,
  fromAlt: string,
  toKey: string,
  toAlt: string
): boolean => {
  if (!rec) return false;
  const ts = rec.timeSchedule || rec.time_schedule;
  const vObj = ts && ts[valKey];
  const fromIso = normalizeIsoDate((vObj && vObj.from) || rec[fromKey] || rec[fromAlt]);
  const toIso = normalizeIsoDate((vObj && vObj.to) || rec[toKey] || rec[toAlt]);
  return Boolean(fromIso && toIso && toIso > fromIso);
};

export const PART1_REQUIRED_FIELDS: FieldDef[] = [
  { key: 'tenderNumber', altKey: 'tender_number', label: 'Tender Number' },
  {
    key: 'plCode',
    altKey: 'pl_code',
    label: 'PL Code',
    isRequired: (rec: any) => isPlCodeRequired(rec?.category || rec?.category_name)
  },
  { key: 'relevantTo', altKey: 'relevant_to', label: 'Unit' },
  { key: 'category', altKey: 'category', label: 'Category' },
  { key: 'description', altKey: 'description', label: 'Description' },
  {
    key: 'initiationDate',
    altKey: 'initiation_date',
    label: 'Initiation of Bid',
    isRequired: isTimeScheduleRequired,
    customCheck: (rec: any) => Boolean(getScheduleRowDate(rec, 1))
  },
  {
    key: 'bidStartDate',
    altKey: 'bid_start_date',
    label: 'Publishing of Bid',
    isRequired: isTimeScheduleRequired,
    customCheck: (rec: any) =>
      Boolean(
        getScheduleRowDate(rec, 5) ||
        normalizeIsoDate(rec?.bidStartDate || rec?.bid_start_date || rec?.paperNoticeDate || rec?.paper_notice_date)
      )
  },
  {
    key: 'bidClosingDate',
    altKey: 'bid_closing_date',
    label: 'Closing of Bid',
    isRequired: isTimeScheduleRequired,
    customCheck: (rec: any) =>
      Boolean(
        getScheduleRowDate(rec, 6) ||
        normalizeIsoDate(rec?.bidClosingDate || rec?.bid_closing_date || rec?.bidOpenDate || rec?.bid_open_date)
      )
  },
  {
    key: 'bidValidityFrom',
    altKey: 'bid_validity_from',
    label: 'Bid Validity Period',
    isRequired: isTimeScheduleRequired,
    customCheck: (rec: any) =>
      checkValidityRange(rec, 'bidValidity', 'bidValidityFrom', 'bid_validity_from', 'bidValidityTo', 'bid_validity_to')
  },
  {
    key: 'bidSecurityValidityFrom',
    altKey: 'bid_security_validity_from',
    label: 'Bid Security Validity Period',
    isRequired: isTimeScheduleRequired,
    customCheck: (rec: any) =>
      checkValidityRange(
        rec,
        'bidSecurityValidity',
        'bidSecurityValidityFrom',
        'bid_security_validity_from',
        'bidSecurityValidityTo',
        'bid_security_validity_to'
      )
  },
  { key: 'tecCommitteeNumber', altKey: 'tec_committee_number', label: 'BEC Committee' }
];

export const PART2_REQUIRED_FIELDS: FieldDef[] = [
  { key: 'approvedDate', altKey: 'approved_date', label: 'Approved Date' },
  {
    key: 'bidderTenderType',
    altKey: 'bidder_tender_type',
    label: 'Tender Type',
    customCheck: (rec: any) => {
      const type = resolveBidderTenderType(rec);
      return !!type;
    }
  },
  {
    key: 'awardedSupplier',
    altKey: 'awarded_supplier',
    label: 'Awarded Supplier',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const s = rec.awardedSupplier || rec.awarded_supplier || rec.awardedTo || rec.awarded_to;
      if (!s) return false;
      if (typeof s === 'object') {
        return !!(s.id || s._id || s.name);
      }
      return typeof s === 'string' && s.trim().length > 0;
    }
  },
  {
    key: 'serviceAgreementStartDate',
    altKey: 'service_agreement_start_date',
    label: 'Agreement Start Date',
    isRequired: (rec: any) => resolveBidderTenderType(rec) === 'service_civil',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const d = rec.serviceAgreementStartDate || rec.service_agreement_start_date || rec.agreementStartDate || rec.agreement_start_date;
      return !!d && String(d).trim().length > 0;
    }
  },
  {
    key: 'serviceAgreementEndDate',
    altKey: 'service_agreement_end_date',
    label: 'Agreement End Date',
    isRequired: (rec: any) => resolveBidderTenderType(rec) === 'service_civil',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const d = rec.serviceAgreementEndDate || rec.service_agreement_end_date || rec.agreementEndDate || rec.agreement_end_date;
      return !!d && String(d).trim().length > 0;
    }
  },
  {
    key: 'dateOfAward',
    altKey: 'date_of_award',
    label: 'Date of Award',
    isRequired: (rec: any) => resolveBidderTenderType(rec) === 'material',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const d = rec.dateOfAward || rec.date_of_award || rec.awardedDate || rec.awarded_date;
      return !!d && String(d).trim().length > 0;
    }
  }
];

export const PART3_REQUIRED_FIELDS: FieldDef[] = [
  { key: 'bidBondNumber', altKey: 'bid_bond_number', label: 'Bid Bond Number' },
  {
    key: 'bidBondBank',
    altKey: 'bid_bond_bank',
    label: 'Bid Bond Bank',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const firstBond = Array.isArray(rec.bidBonds) && rec.bidBonds.length > 0
        ? rec.bidBonds[0]
        : (Array.isArray(rec.bid_bonds) && rec.bid_bonds.length > 0 ? rec.bid_bonds[0] : null);
      const rawType = firstBond?.bondType ?? rec.bidBondType ?? rec.bid_bond_type ?? '';
      const rawBank = firstBond?.bank ?? rec.bidBondBank ?? rec.bid_bond_bank ?? '';
      const resolved = resolveBondTypeAndBank(rawType, rawBank);
      if (resolved.bondType === 'piv') return true;
      if (resolved.bondType === 'bank' || resolved.bondType === 'cheque') {
        return Boolean(resolved.bank);
      }
      return Boolean(String(rawBank || '').trim());
    }
  },
  {
    key: 'bidValidityPeriod',
    altKey: 'bid_validity_period',
    label: 'Bid Validity Date',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const d = rec.bidValidityDate || rec.bid_validity_date || rec.bidValidityPeriod || rec.bid_validity_period;
      return !!d && String(d).trim().length > 0;
    }
  },
  { key: 'performanceBondNumber', altKey: 'performance_bond_number', label: 'Performance Bond Number' },
  {
    key: 'performanceBondBank',
    altKey: 'performance_bond_bank',
    label: 'Performance Bond Bank',
    customCheck: (rec: any) => {
      if (!rec) return false;
      const rawType = rec.performanceBondType ?? rec.performance_bond_type ?? '';
      const rawBank = rec.performanceBondBank ?? rec.performance_bond_bank ?? '';
      const resolved = resolveBondTypeAndBank(rawType, rawBank);
      if (resolved.bondType === 'piv') return true;
      if (resolved.bondType === 'bank' || resolved.bondType === 'cheque') {
        return Boolean(resolved.bank);
      }
      return Boolean(String(rawBank || '').trim());
    }
  },
  { key: 'status', altKey: 'status', label: 'Status' }
];

const checkFieldFilled = (record: any, def: FieldDef): boolean => {
  if (!record) return false;
  if (def.customCheck) {
    return def.customCheck(record);
  }
  const val = record[def.key] !== undefined ? record[def.key] : record[def.altKey];
  if (val === null || val === undefined) return false;
  if (typeof val === 'string') return val.trim().length > 0;
  return true;
};

const computePartDetail = (record: any, defs: FieldDef[], partNumber: number, ownerLabel: string): PartDetail => {
  const activeDefs = record
    ? defs.filter(def => !def.isRequired || def.isRequired(record))
    : defs;

  if (!record) {
    return {
      partNumber,
      ownerLabel,
      status: 'not_filled',
      filledCount: 0,
      requiredCount: activeDefs.length,
      missingFields: activeDefs.map(d => d.label)
    };
  }

  const missing: string[] = [];
  let filled = 0;

  activeDefs.forEach(def => {
    if (checkFieldFilled(record, def)) {
      filled += 1;
    } else {
      missing.push(def.label);
    }
  });

  let status: PartStatus = 'not_filled';
  if (filled === activeDefs.length) {
    status = 'completed';
  } else if (filled > 0) {
    status = 'in_progress';
  }

  return {
    partNumber,
    ownerLabel,
    status,
    filledCount: filled,
    requiredCount: activeDefs.length,
    missingFields: missing
  };
};

/**
 * Computes complete status, counts and missing fields across all 3 parts.
 * Never crashes on null, undefined or empty record.
 */
export function getPartCompletion(record: Partial<TmsRecord> | null | undefined): RecordCompletion {
  const p1 = computePartDetail(record, PART1_REQUIRED_FIELDS, 1, 'Clerk 1');
  const p2 = computePartDetail(record, PART2_REQUIRED_FIELDS, 2, 'Clerk 2');
  const p3 = computePartDetail(record, PART3_REQUIRED_FIELDS, 3, 'Clerk 3');

  let completedParts = 0;
  if (p1.status === 'completed') completedParts += 1;
  if (p2.status === 'completed') completedParts += 1;
  if (p3.status === 'completed') completedParts += 1;

  const percentage = Math.round((completedParts / 3) * 100);

  return {
    part1: p1,
    part2: p2,
    part3: p3,
    overall: {
      completedParts,
      totalParts: 3,
      percentage,
      isFullyCompleted: completedParts === 3
    }
  };
}

export function getPartStatusColor(status: PartStatus) {
  if (status === 'completed') {
    return {
      bg: '#DCFCE7',
      text: '#15803D',
      border: '#86EFAC',
      className: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
      badgeClasses: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
      dotClass: 'bg-emerald-500',
      textClass: 'text-emerald-700 font-bold',
      iconClass: 'text-emerald-600',
      stepBgClass: 'bg-emerald-500 text-white ring-emerald-100',
      label: 'Completed'
    };
  }
  return {
    bg: '#FEF9C3',
    text: '#A16207',
    border: '#FDE047',
    className: 'bg-[#FEF9C3] text-[#A16207] border-[#FDE047]',
    badgeClasses: 'bg-[#FEF9C3] text-[#A16207] border-[#FDE047]',
    dotClass: 'bg-yellow-500',
    textClass: 'text-yellow-700 font-bold',
    iconClass: 'text-yellow-600',
    stepBgClass: 'bg-yellow-500 text-white ring-yellow-100',
    label: status === 'in_progress' ? 'In progress' : 'Not filled'
  };
}

export function getPartStatusClasses(status: PartStatus): string {
  return getPartStatusColor(status).className;
}

