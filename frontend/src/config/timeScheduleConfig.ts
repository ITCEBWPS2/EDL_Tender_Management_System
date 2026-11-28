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
  isOptional: boolean;
  defaultApplicable: boolean;
}

export const TIME_SCHEDULE_STEPS: TimeScheduleStepMeta[] = [
  {
    key: 'initiation',
    no: 1,
    activity: 'Initiation of Bid',
    defaultDuration: 0,
    isManual: true,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'draft_prep',
    no: 2,
    activity: 'Preparation of Draft Bid Document & TEC appointment',
    defaultDuration: 1,
    isManual: true,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'tec_review',
    no: 3,
    activity: 'Review the draft bid document by TEC (if necessary)',
    defaultDuration: 2,
    isManual: true,
    isOptional: true,
    defaultApplicable: false
  },
  {
    key: 'draft_approval',
    no: 4,
    activity: 'Approval for draft bid document (if necessary)',
    defaultDuration: 2,
    isManual: true,
    isOptional: true,
    defaultApplicable: false
  },
  {
    key: 'publishing',
    no: 5,
    activity: 'Publishing of Bid/ Sending Letters to Suppliers',
    defaultDuration: 1,
    isManual: true,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'closing',
    no: 6,
    activity: 'Closing of Bid (an extra week in case of extension)',
    defaultDuration: 3,
    isManual: true,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'tec_forwarding',
    no: 7,
    activity: 'TEC forwarding',
    defaultDuration: 1,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'tec_evaluation',
    no: 8,
    activity: 'TEC Evaluation (for clarification)',
    defaultDuration: 2,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'ppc_determination',
    no: 9,
    activity: 'Determination of PPC approval',
    defaultDuration: 1,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'award_letter',
    no: 10,
    activity: 'Issuing letter of award',
    defaultDuration: 1,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'performance_bond',
    no: 11,
    activity: 'Submission of Performance Bond',
    defaultDuration: 2,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  },
  {
    key: 'contract_signing',
    no: 12,
    activity: 'Signing Contract / Delivery Date',
    defaultDuration: 2,
    isManual: false,
    isOptional: false,
    defaultApplicable: true
  }
];

export function createDefaultTimeSchedule(): TimeScheduleData {
  return {
    steps: TIME_SCHEDULE_STEPS.map((meta) => ({
      key: meta.key,
      no: meta.no,
      activity: meta.activity,
      duration: meta.defaultDuration,
      applicable: meta.defaultApplicable,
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

export function normalizeIsoDate(val: string | Date | null | undefined): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return null;
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, '0');
    const d = String(val.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  if (!str || str === '-' || /^-+$/.test(str)) return null;
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  const test = new Date(Date.UTC(y, m - 1, d));
  if (
    test.getUTCFullYear() !== y ||
    test.getUTCMonth() !== m - 1 ||
    test.getUTCDate() !== d
  ) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function addDaysIso(isoDate: string | null | undefined, days: number): string | null {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + (Number(days) || 0)));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

export function isWeekendIso(isoDate: string | null | undefined): boolean {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return false;
  const [y, m, d] = norm.split('-').map((n) => parseInt(n, 10));
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

export function normalizeTimeScheduleInput(
  raw: any,
  legacyDates: { bidStartDate?: string | null; bidOpenDate?: string | null; fileSentToTecDate?: string | null } = {}
): TimeScheduleData {
  const def = createDefaultTimeSchedule();

  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.steps) || raw.steps.length === 0) {
    const bidStart = normalizeIsoDate(legacyDates.bidStartDate);
    const bidOpen = normalizeIsoDate(legacyDates.bidOpenDate);
    const fileSent = normalizeIsoDate(legacyDates.fileSentToTecDate);

    if (bidStart) {
      const s5 = def.steps.find((s) => s.no === 5);
      if (s5) {
        s5.expectedDate = bidStart;
        s5.actualDate = bidStart;
      }
    }
    if (bidOpen) {
      const s6 = def.steps.find((s) => s.no === 6);
      if (s6) {
        s6.expectedDate = bidOpen;
        s6.actualDate = bidOpen;
      }
      def.bidValidity.from = bidOpen;
      def.bidValidity.to = addDaysIso(bidOpen, def.bidValidity.days);
      def.bidSecurityValidity.from = bidOpen;
      def.bidSecurityValidity.to = addDaysIso(bidOpen, def.bidSecurityValidity.days);
    }
    if (fileSent) {
      const s7 = def.steps.find((s) => s.no === 7);
      if (s7) {
        s7.actualDate = fileSent;
      }
    }
    return def;
  }

  const steps: TimeScheduleStep[] = TIME_SCHEDULE_STEPS.map((meta) => {
    const found = raw.steps.find((s: any) => s && (s.key === meta.key || Number(s.no) === meta.no)) || {};
    let duration = Number(found.duration);
    if (!Number.isFinite(duration) || duration < 0) {
      duration = meta.defaultDuration;
    } else {
      duration = Math.min(52, Math.floor(duration));
    }

    const applicable = meta.isOptional ? Boolean(found.applicable) : true;

    return {
      key: meta.key,
      no: meta.no,
      activity: meta.activity,
      duration,
      applicable,
      expectedDate: applicable ? normalizeIsoDate(found.expectedDate) : null,
      expectedOverridden: meta.isManual ? false : Boolean(found.expectedOverridden),
      actualDate: applicable ? normalizeIsoDate(found.actualDate) : null,
      actualOverridden: Boolean(found.actualOverridden)
    };
  });

  const normVal = (valObj: any, defaultDays: number): ValidityPeriod => {
    const src = valObj && typeof valObj === 'object' ? valObj : {};
    let days = Number(src.days);
    if (!Number.isFinite(days) || days < 0) days = defaultDays;
    days = Math.floor(days);
    return {
      from: normalizeIsoDate(src.from),
      to: normalizeIsoDate(src.to),
      days,
      toOverridden: Boolean(src.toOverridden),
      fromOverridden: Boolean(src.fromOverridden)
    };
  };

  return {
    steps,
    bidValidity: normVal(raw.bidValidity, VALIDITY_DEFAULTS.bidValidityDays),
    bidSecurityValidity: normVal(raw.bidSecurityValidity, VALIDITY_DEFAULTS.bidSecurityValidityDays)
  };
}

export function recalculateTimeSchedule(input: TimeScheduleData): TimeScheduleData {
  const schedule = normalizeTimeScheduleInput(input);
  const byNo = new Map(schedule.steps.map((s) => [s.no, s]));

  // Manual steps 1, 2, 5, 6: default actualDate to expectedDate unless actualOverridden
  [1, 2, 5, 6].forEach((no) => {
    const step = byNo.get(no);
    if (step && !step.actualOverridden) {
      step.actualDate = step.expectedDate;
    }
  });

  // Steps 3 and 4: if not applicable, clear dates
  [3, 4].forEach((no) => {
    const step = byNo.get(no);
    if (step && !step.applicable) {
      step.expectedDate = null;
      step.actualDate = null;
    }
  });

  const s6 = byNo.get(6);
  const s6Date = s6 ? s6.expectedDate : null;

  const s7 = byNo.get(7);
  if (s7 && !s7.expectedOverridden) {
    s7.expectedDate = s6Date ? addDaysIso(s6Date, s7.duration * 7) : null;
  }

  const s8 = byNo.get(8);
  if (s8 && !s8.expectedOverridden) {
    s8.expectedDate = s6Date ? addDaysIso(s6Date, s8.duration * 7) : null;
  }

  const s8Date = s8 ? s8.expectedDate : null;
  const s9 = byNo.get(9);
  if (s9 && !s9.expectedOverridden) {
    s9.expectedDate = s8Date ? addDaysIso(s8Date, s9.duration * 7) : null;
  }

  const s9Date = s9 ? s9.expectedDate : null;
  const s10 = byNo.get(10);
  if (s10 && !s10.expectedOverridden) {
    s10.expectedDate = s9Date ? addDaysIso(s9Date, s10.duration * 7) : null;
  }

  const s10Date = s10 ? s10.expectedDate : null;
  const s11 = byNo.get(11);
  if (s11 && !s11.expectedOverridden) {
    s11.expectedDate = s10Date ? addDaysIso(s10Date, s11.duration * 7) : null;
  }

  const s12 = byNo.get(12);
  if (s12 && !s12.expectedOverridden) {
    s12.expectedDate = s10Date ? addDaysIso(s10Date, s12.duration * 7) : null;
  }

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

export function deriveLegacyDatesFromSchedule(schedule: TimeScheduleData): {
  bidStartDate: string | null;
  bidOpenDate: string | null;
  fileSentToTecDate: string | null;
} {
  const norm = normalizeTimeScheduleInput(schedule);
  const byNo = new Map(norm.steps.map((s) => [s.no, s]));
  const s5 = byNo.get(5);
  const s6 = byNo.get(6);
  const s7 = byNo.get(7);

  return {
    bidStartDate: s5?.expectedDate || null,
    bidOpenDate: s6?.expectedDate || null,
    fileSentToTecDate: s7?.actualDate || s7?.expectedDate || null
  };
}
