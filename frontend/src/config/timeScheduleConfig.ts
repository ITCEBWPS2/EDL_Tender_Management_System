/**
 * Shared configuration and auto-calculation logic for the Bid Time Schedule (Frontend).
 * Mirrors backend/src/config/timeScheduleConfig.js.
 */

export const VALIDITY_DEFAULTS = {
  bidValidityDays: 92,
  bidSecurityValidityDays: 118
} as const;

export interface TimeScheduleStep {
  key: string;
  no: number;
  activity: string;
  duration: number;
  applicable: boolean;
  expectedDate: string | null; // YYYY-MM-DD or null
  expectedOverridden: boolean;
  actualDate: string | null; // YYYY-MM-DD or null
  actualOverridden?: boolean;
}

export interface ValidityPeriod {
  from: string | null;
  to: string | null;
  days: number;
  toOverridden: boolean;
  fromOverridden?: boolean;
}

export interface TimeScheduleData {
  steps: TimeScheduleStep[];
  bidValidity: ValidityPeriod;
  bidSecurityValidity: ValidityPeriod;
}

export interface TimeScheduleStepMeta {
  key: string;
  no: number;
  activity: string;
  defaultDuration: number;
  isManual: boolean;
}

export const TIME_SCHEDULE_STEPS: TimeScheduleStepMeta[] = [
  { key: 'initiation', no: 1, activity: 'Initiation of Bid', defaultDuration: 0, isManual: true },
  { key: 'tec_appointment_approval', no: 2, activity: 'Approval for appointment of TEC', defaultDuration: 1, isManual: false },
  { key: 'tec_review', no: 3, activity: 'Review the draft bid document by TEC', defaultDuration: 2, isManual: false },
  { key: 'dpc_approval', no: 4, activity: 'DPC approval for draft bid document', defaultDuration: 2, isManual: false },
  { key: 'publishing', no: 5, activity: 'Publishing bid on newspaper', defaultDuration: 1, isManual: true },
  { key: 'closing', no: 6, activity: 'Closing of Bid', defaultDuration: 3, isManual: false },
  { key: 'tec_handover', no: 7, activity: 'Handing over of offers to TEC for evaluation', defaultDuration: 1, isManual: false },
  { key: 'tec_evaluation', no: 8, activity: 'Evaluation of offers by TEC', defaultDuration: 2, isManual: false },
  { key: 'clarification', no: 9, activity: 'Additional time allowed for clarrification (if required)', defaultDuration: 3, isManual: false },
  { key: 'pc_determination', no: 10, activity: 'Determination by Procurement Committee', defaultDuration: 2, isManual: false },
  { key: 'award_letter', no: 11, activity: 'Issue of Letter of Award', defaultDuration: 1, isManual: false },
  { key: 'performance_bond', no: 12, activity: 'Submission of Performance Bond', defaultDuration: 2, isManual: false },
  { key: 'contract_signing', no: 13, activity: 'Signing of Contract', defaultDuration: 1, isManual: false },
  { key: 'delivery', no: 14, activity: 'Expected date of delivery', defaultDuration: 12, isManual: false }
];

export function createDefaultTimeSchedule(): TimeScheduleData {
  return {
    steps: TIME_SCHEDULE_STEPS.map((meta) => ({
      key: meta.key,
      no: meta.no,
      activity: meta.activity,
      duration: meta.defaultDuration,
      applicable: true,
      expectedDate: null,
      expectedOverridden: false,
      actualDate: null,
      actualOverridden: false
    })),
    bidValidity: {
      from: null,
      to: null,
      days: VALIDITY_DEFAULTS.bidValidityDays,
      toOverridden: false,
      fromOverridden: false
    },
    bidSecurityValidity: {
      from: null,
      to: null,
      days: VALIDITY_DEFAULTS.bidSecurityValidityDays,
      toOverridden: false,
      fromOverridden: false
    }
  };
}

export function normalizeIsoDate(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str) return null;
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const dmyMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
}

export function addDaysIso(isoDate: string | null | undefined, days: number): string | null {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + (Number(days) || 0));
  return dt.toISOString().slice(0, 10);
}

export function normalizeTimeScheduleInput(
  raw: Partial<TimeScheduleData> | null | undefined,
  legacyDates: { bidStartDate?: string; bidOpenDate?: string; fileSentToTecDate?: string } = {}
): TimeScheduleData {
  const base = createDefaultTimeSchedule();
  if (!raw || typeof raw !== 'object') {
    const byNo = new Map(base.steps.map((s) => [s.no, s]));
    if (legacyDates.bidStartDate) byNo.get(5)!.expectedDate = normalizeIsoDate(legacyDates.bidStartDate);
    if (legacyDates.bidOpenDate) byNo.get(6)!.expectedDate = normalizeIsoDate(legacyDates.bidOpenDate);
    return base;
  }

  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const rawByNo = new Map(rawSteps.map((s) => [Number(s.no), s]));
  const rawByKey = new Map(rawSteps.map((s) => [s.key, s]));

  base.steps = TIME_SCHEDULE_STEPS.map((meta) => {
    const incoming = rawByKey.get(meta.key) || rawByNo.get(meta.no);
    const dur =
      incoming && incoming.duration !== undefined && incoming.duration !== null && String(incoming.duration) !== ''
        ? Math.max(0, Number(incoming.duration) || 0)
        : meta.defaultDuration;
    return {
      key: meta.key,
      no: meta.no,
      activity: meta.activity,
      duration: dur,
      applicable: true,
      expectedDate: incoming ? normalizeIsoDate(incoming.expectedDate) : null,
      expectedOverridden: Boolean(incoming && incoming.expectedOverridden),
      actualDate: incoming ? normalizeIsoDate(incoming.actualDate) : null,
      actualOverridden: Boolean(incoming && incoming.actualOverridden)
    };
  });

  if (raw.bidValidity && typeof raw.bidValidity === 'object') {
    base.bidValidity = {
      from: normalizeIsoDate(raw.bidValidity.from),
      to: normalizeIsoDate(raw.bidValidity.to),
      days: Number(raw.bidValidity.days) || VALIDITY_DEFAULTS.bidValidityDays,
      toOverridden: Boolean(raw.bidValidity.toOverridden),
      fromOverridden: Boolean(raw.bidValidity.fromOverridden)
    };
  }
  if (raw.bidSecurityValidity && typeof raw.bidSecurityValidity === 'object') {
    base.bidSecurityValidity = {
      from: normalizeIsoDate(raw.bidSecurityValidity.from),
      to: normalizeIsoDate(raw.bidSecurityValidity.to),
      days: Number(raw.bidSecurityValidity.days) || VALIDITY_DEFAULTS.bidSecurityValidityDays,
      toOverridden: Boolean(raw.bidSecurityValidity.toOverridden),
      fromOverridden: Boolean(raw.bidSecurityValidity.fromOverridden)
    };
  }

  return base;
}

export function recalculateTimeSchedule(inputSchedule: Partial<TimeScheduleData> | null | undefined): TimeScheduleData {
  const schedule = normalizeTimeScheduleInput(inputSchedule);
  const byNo = new Map(schedule.steps.map((s) => [s.no, s]));

  // Steps 2, 3, 4 chain from Step 1
  for (let no = 2; no <= 4; no += 1) {
    const prev = byNo.get(no - 1);
    const curr = byNo.get(no);
    if (curr) {
      curr.expectedDate = prev && prev.expectedDate ? addDaysIso(prev.expectedDate, curr.duration * 7) : null;
    }
  }

  // Steps 6..14 chain from Step 5
  for (let no = 6; no <= 14; no += 1) {
    const prev = byNo.get(no - 1);
    const curr = byNo.get(no);
    if (curr) {
      curr.expectedDate = prev && prev.expectedDate ? addDaysIso(prev.expectedDate, curr.duration * 7) : null;
    }
  }

  const s6 = byNo.get(6);
  const s6Date = s6 ? s6.expectedDate : null;
  const recalcVal = (v: ValidityPeriod) => {
    if (!v.fromOverridden) {
      v.from = s6Date || null;
    }
    if (!v.toOverridden) {
      v.to = v.from ? addDaysIso(v.from, v.days) : null;
    }
  };

  recalcVal(schedule.bidValidity);
  recalcVal(schedule.bidSecurityValidity);

  return schedule;
}

export function getTotalDurationWeeks(schedule: TimeScheduleData): number {
  return schedule.steps.reduce((sum, s) => sum + (Number(s.duration) || 0), 0);
}

export function deriveLegacyDatesFromSchedule(schedule: TimeScheduleData) {
  const norm = normalizeTimeScheduleInput(schedule);
  const byNo = new Map(norm.steps.map((s) => [s.no, s]));
  const s5 = byNo.get(5);
  const s6 = byNo.get(6);
  const s7 = byNo.get(7);

  return {
    bidStartDate: s5?.expectedDate || '',
    bidOpenDate: s6?.expectedDate || '',
    fileSentToTecDate: s7?.actualDate || s7?.expectedDate || ''
  };
}
