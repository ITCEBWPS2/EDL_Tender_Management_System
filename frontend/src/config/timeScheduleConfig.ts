/**
 * Shared configuration and auto-calculation logic for the Bid Time Schedule (Frontend).
 * Mirrors backend/src/config/timeScheduleConfig.js.
 */

export interface TimeScheduleRow {
  no: number;
  activity: string;
  durationWeeks: number;
  expectedDate: string; // YYYY-MM-DD or ''
  isManual: boolean;
  isOverridden: boolean;
  notRequired: boolean;
  actualDate: string; // YYYY-MM-DD or ''
}

export interface DefaultTimeScheduleActivity {
  no: number;
  activity: string;
  durationWeeks: number;
  isManual: boolean;
  isOptional: boolean;
}

export const DEFAULT_TIME_SCHEDULE_ACTIVITIES: DefaultTimeScheduleActivity[] = [
  {
    no: 1,
    activity: 'Initiation of Bid',
    durationWeeks: 0,
    isManual: true,
    isOptional: false
  },
  {
    no: 2,
    activity: 'Preparation of Draft Bid Document & BEC appointment',
    durationWeeks: 1,
    isManual: true,
    isOptional: false
  },
  {
    no: 3,
    activity: 'Review the draft bid document by BEC (if necessary)',
    durationWeeks: 2,
    isManual: false,
    isOptional: true
  },
  {
    no: 4,
    activity: 'Approval for draft bid document (if necessary)',
    durationWeeks: 2,
    isManual: false,
    isOptional: true
  },
  {
    no: 5,
    activity: 'Publishing of Bid / Sending Letters to Suppliers',
    durationWeeks: 1,
    isManual: true,
    isOptional: false
  },
  {
    no: 6,
    activity: 'Closing of Bid (an extra week in case of extension)',
    durationWeeks: 3,
    isManual: true,
    isOptional: false
  },
  {
    no: 7,
    activity: 'BEC forwarding',
    durationWeeks: 1,
    isManual: false,
    isOptional: false
  },
  {
    no: 8,
    activity: 'BEC Evaluation (for clarification)',
    durationWeeks: 2,
    isManual: false,
    isOptional: false
  },
  {
    no: 9,
    activity: 'Determination of PPC approval',
    durationWeeks: 1,
    isManual: false,
    isOptional: false
  },
  {
    no: 10,
    activity: 'Issuing letter of award',
    durationWeeks: 1,
    isManual: false,
    isOptional: false
  },
  {
    no: 11,
    activity: 'Submission of Performance Bond',
    durationWeeks: 2,
    isManual: false,
    isOptional: false
  },
  {
    no: 12,
    activity: 'Signing Contract / Delivery Date',
    durationWeeks: 2,
    isManual: false,
    isOptional: false
  }
];

export function createDefaultTimeSchedule(): TimeScheduleRow[] {
  return DEFAULT_TIME_SCHEDULE_ACTIVITIES.map((item) => ({
    no: item.no,
    activity: item.activity,
    durationWeeks: item.durationWeeks,
    expectedDate: '',
    isManual: item.isManual,
    isOverridden: false,
    notRequired: false,
    actualDate: ''
  }));
}

export function normalizeIsoDate(val: string | Date | null | undefined): string {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, '0');
    const d = String(val.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  const test = new Date(Date.UTC(y, m - 1, d));
  if (
    test.getUTCFullYear() !== y ||
    test.getUTCMonth() !== m - 1 ||
    test.getUTCDate() !== d
  ) {
    return '';
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  const [y, m, d] = norm.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + (Number(days) || 0)));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

export function recalculateTimeSchedule(rows: TimeScheduleRow[]): TimeScheduleRow[] {
  if (!Array.isArray(rows) || rows.length === 0) {
    return [];
  }

  let anchorDate = '';

  return rows.map((row, idx) => {
    const no = Number(row.no) || idx + 1;
    const defaultMeta = DEFAULT_TIME_SCHEDULE_ACTIVITIES.find((d) => d.no === no);
    const isManual = row.isManual !== undefined ? Boolean(row.isManual) : Boolean(defaultMeta?.isManual);
    const isOverridden = isManual ? false : Boolean(row.isOverridden);
    const notRequired = Boolean(row.notRequired);

    let durationWeeks = Number(row.durationWeeks);
    if (!Number.isFinite(durationWeeks) || durationWeeks < 0) {
      durationWeeks = defaultMeta ? defaultMeta.durationWeeks : 0;
    } else if (durationWeeks > 52) {
      durationWeeks = 52;
    }
    durationWeeks = Math.round(durationWeeks);

    const activity = typeof row.activity === 'string'
      ? row.activity.slice(0, 150)
      : (defaultMeta?.activity || '');

    const actualDate = normalizeIsoDate(row.actualDate);
    let expectedDate = normalizeIsoDate(row.expectedDate);

    if (notRequired) {
      expectedDate = '';
    } else if (isManual || isOverridden) {
      anchorDate = expectedDate;
    } else {
      if (anchorDate) {
        expectedDate = addDaysIso(anchorDate, durationWeeks * 7);
        anchorDate = expectedDate;
      } else {
        expectedDate = '';
        anchorDate = '';
      }
    }

    return {
      no,
      activity,
      durationWeeks,
      expectedDate,
      isManual,
      isOverridden,
      notRequired,
      actualDate
    };
  });
}

export function getBackwardDateWarnings(rows: TimeScheduleRow[]): Array<{ no: number; activity: string }> {
  const warnings: Array<{ no: number; activity: string }> = [];
  let prevDate = '';
  for (const row of rows) {
    if (row.notRequired || !row.expectedDate) continue;
    if (prevDate && row.expectedDate < prevDate) {
      warnings.push({ no: row.no, activity: row.activity });
    }
    prevDate = row.expectedDate;
  }
  return warnings;
}
