import { Record as TmsRecord } from './types';
import { isPlCodeRequired } from '../config/plCodeRule';
import { getBidderFormType, resolveBidderTenderType } from '../config/bidderFormType';
import { resolveBondTypeAndBank } from './bidSecurity';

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

