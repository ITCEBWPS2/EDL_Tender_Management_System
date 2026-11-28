/**
 * Shared configuration and auto-calculation logic for the Bid Time Schedule.
 * Used by backend controllers, Word/PDF generators, and mirrored in frontend config.
 */

const DEFAULT_TIME_SCHEDULE_ACTIVITIES = [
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

function createDefaultTimeSchedule() {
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

/**
 * Normalize a date input (Date, ISO string, etc.) to YYYY-MM-DD or ''.
 */
function normalizeIsoDate(val) {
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

/**
 * Add days to a YYYY-MM-DD string using pure UTC calendar math.
 */
function addDaysIso(isoDate, days) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  const [y, m, d] = norm.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + (Number(days) || 0)));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

/**
 * Recalculate expectedDate for auto-calculated rows in order.
 * - Rows with notRequired=true get expectedDate='' and are skipped by the chain.
 * - Manual rows (isManual=true) or overridden rows (isOverridden=true) keep their expectedDate
 *   and update the chain anchor (or clear it if empty).
 * - Auto rows compute previousAnchor + durationWeeks * 7 days, or '' if anchor is missing.
 */
function recalculateTimeSchedule(rows) {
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
      ? row.activity.trim().slice(0, 150)
      : (defaultMeta?.activity || '');

    const actualDate = normalizeIsoDate(row.actualDate);
    let expectedDate = normalizeIsoDate(row.expectedDate);

    if (notRequired) {
      expectedDate = '';
      // Chain skips "not required" rows; anchorDate remains unchanged.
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

module.exports = {
  DEFAULT_TIME_SCHEDULE_ACTIVITIES,
  createDefaultTimeSchedule,
  normalizeIsoDate,
  addDaysIso,
  recalculateTimeSchedule
};
