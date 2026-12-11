/**
 * Shared configuration and auto-calculation logic for the Bid Time Schedule.
 * Official 12-activity "Time Schedule of Bid" layout (backend CommonJS mirror).
 * Mirrors frontend/src/config/timeScheduleConfig.ts.
 */

const VALIDITY_DEFAULTS = {
  bidValidityDays: 92,
  bidSecurityValidityDays: 118
};

const TIME_SCHEDULE_ACTIVITIES = [
  { id: 1, key: 'initiation', label: 'Initiation of Bid', defaultWeeks: 0, source: 'manual' },
  { id: 2, key: 'draft_and_tec', label: 'Preparation of Draft Bid Document & TEC appointment', defaultWeeks: 1, source: 1 },
  { id: 3, key: 'tec_review', label: 'Review the draft bid document by TEC (if necessary)', defaultWeeks: 2, source: 2 },
  { id: 4, key: 'draft_approval', label: 'Approval for draft bid document (if necessary)', defaultWeeks: 2, source: 3 },
  { id: 5, key: 'publishing', label: 'Publishing of Bid/ Sending Letters to Suppliers', defaultWeeks: 1, source: 'manual' },
  { id: 6, key: 'closing', label: 'Closing of Bid (an extra week in case of extension)', defaultWeeks: 3, source: 'manual' },
  { id: 7, key: 'tec_forwarding', label: 'TEC forwarding', defaultWeeks: 1, source: 6 },
  { id: 8, key: 'tec_evaluation', label: 'TEC Evaluation (for clarification)', defaultWeeks: 2, source: 7 },
  { id: 9, key: 'ppc_determination', label: 'Determination of PPC approval', defaultWeeks: 1, source: 8 },
  { id: 10, key: 'award_letter', label: 'Issuing letter of award', defaultWeeks: 1, source: 9 },
  { id: 11, key: 'performance_bond', label: 'Submission of Performance Bond', defaultWeeks: 2, source: 10 },
  { id: 12, key: 'contract_signing', label: 'Signing Contract / Delivery Date', defaultWeeks: 2, source: 10 }
];

const TIME_SCHEDULE_STEPS = TIME_SCHEDULE_ACTIVITIES.map((item) => ({
  key: item.key,
  no: item.id,
  activity: item.label,
  defaultDuration: item.defaultWeeks,
  isManual: item.source === 'manual',
  source: item.source
}));

const LEGACY_KEYS = new Set([
  'tec_appointment_approval',
  'dpc_approval',
  'tec_handover',
  'clarification',
  'pc_determination',
  'delivery'
]);

const LEGACY_TO_NEW_ID = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7,
  8: 8,
  10: 9,
  11: 10,
  12: 11,
  13: 12
};

const LEGACY_UNUSED_NOS = new Set([9, 14]);
const LEGACY_UNUSED_KEYS = new Set(['clarification', 'delivery']);

function normalizeIsoDate(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (!str) return null;
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const dotMatch = str.match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
  if (dotMatch) return `${dotMatch[1]}-${dotMatch[2]}-${dotMatch[3]}`;
  const dmyMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function formatDotDate(isoDate) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  return norm.replace(/-/g, '.');
}

function formatDisplayDate(isoDate) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
}

function addDaysIso(isoDate, days) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + (Number(days) || 0));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(startIso, endIso) {
  const sNorm = normalizeIsoDate(startIso);
  const eNorm = normalizeIsoDate(endIso);
  if (!sNorm || !eNorm) return null;
  const [sy, sm, sd] = sNorm.split('-').map(Number);
  const [ey, em, ed] = eNorm.split('-').map(Number);
  const sMs = Date.UTC(sy, sm - 1, sd);
  const eMs = Date.UTC(ey, em - 1, ed);
  return Math.round((eMs - sMs) / 86400000);
}

function clampWeeks(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(52, Math.max(0, Math.trunc(n)));
}

/**
 * Pure schedule calculator using UTC date-only arithmetic (1 week = 7 calendar days).
 */
function computeSchedule(
  config = TIME_SCHEDULE_ACTIVITIES,
  manualDates = {},
  durations = {},
  overrides = {}
) {
  const dateById = new Map();

  return (config || TIME_SCHEDULE_ACTIVITIES).map((item) => {
    const rawWeeks =
      durations && Object.prototype.hasOwnProperty.call(durations, item.id)
        ? durations[item.id]
        : durations && Object.prototype.hasOwnProperty.call(durations, item.key)
          ? durations[item.key]
          : item.defaultWeeks;
    const weeks = clampWeeks(rawWeeks, item.defaultWeeks);

    let date = null;
    let source = 'auto';
    let overridden = false;

    if (item.source === 'manual') {
      const mVal =
        (manualDates && (manualDates[item.id] ?? manualDates[item.key])) || null;
      date = normalizeIsoDate(mVal);
      source = 'manual';
      overridden = false;
    } else {
      const oVal =
        (overrides && (overrides[item.id] ?? overrides[item.key])) || null;
      const overrideIso = normalizeIsoDate(oVal);
      if (overrideIso) {
        date = overrideIso;
        source = 'manual';
        overridden = true;
      } else {
        const upstreamDate = dateById.get(item.source) || null;
        date = upstreamDate ? addDaysIso(upstreamDate, weeks * 7) : null;
        source = 'auto';
        overridden = false;
      }
    }

    dateById.set(item.id, date);

    return {
      id: item.id,
      key: item.key,
      label: item.label,
      weeks,
      date,
      source,
      overridden
    };
  });
}

function syncStepsAndActivities(schedule, computedRows, existingById) {
  const activities = computedRows.map((row) => {
    const prev = existingById.get(row.id) || {};
    return {
      id: row.id,
      key: row.key,
      label: row.label,
      weeks: row.weeks,
      date: row.date,
      actualDate: normalizeIsoDate(prev.actualDate),
      source: row.source,
      overridden: Boolean(row.overridden)
    };
  });

  const steps = activities.map((act) => ({
    key: act.key,
    no: act.id,
    activity: act.label,
    duration: act.weeks,
    applicable: true,
    expectedDate: act.date,
    expectedOverridden: Boolean(act.overridden),
    actualDate: act.actualDate,
    actualOverridden: Boolean(act.actualDate),
    source: act.source
  }));

  schedule.schemaVersion = 2;
  schedule.activities = activities;
  schedule.steps = steps;
  return schedule;
}

function createDefaultTimeSchedule() {
  const computed = computeSchedule(TIME_SCHEDULE_ACTIVITIES, {}, {}, {});
  const base = {
    schemaVersion: 2,
    activities: [],
    steps: [],
    bidValidity: {
      from: null,
      to: null,
      fromOverridden: false
    },
    bidSecurityValidity: {
      from: null,
      to: null,
      fromOverridden: false
    }
  };
  return syncStepsAndActivities(base, computed, new Map());
}

function isLegacyFourteenStepSchedule(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.schemaVersion === 2 && Array.isArray(raw.activities) && raw.activities.length === 12) {
    return false;
  }
  if (!Array.isArray(raw.steps) || raw.steps.length === 0) return false;
  if (raw.steps.length > 12) return true;
  return raw.steps.some((s) => {
    if (!s) return false;
    if (LEGACY_KEYS.has(String(s.key || ''))) return true;
    const act = String(s.activity || '');
    return (
      act === 'Approval for appointment of TEC' ||
      act === 'Determination by Procurement Committee' ||
      act === 'Issue of Letter of Award' ||
      act === 'Signing of Contract'
    );
  });
}

function migrateLegacySteps(rawSteps) {
  const mappedByNewId = new Map();
  const unused = [];

  for (const step of rawSteps) {
    if (!step || typeof step !== 'object') continue;
    const oldNo = Number(step.no);
    const oldKey = String(step.key || '');
    const oldAct = String(step.activity || '');

    if (LEGACY_UNUSED_NOS.has(oldNo) || LEGACY_UNUSED_KEYS.has(oldKey)) {
      unused.push({ ...step });
      continue;
    }

    let newId = LEGACY_TO_NEW_ID[oldNo];
    if (!newId) {
      if (oldKey === 'tec_appointment_approval' || oldAct === 'Approval for appointment of TEC') newId = 2;
      else if (oldKey === 'tec_review') newId = 3;
      else if (oldKey === 'dpc_approval') newId = 4;
      else if (oldKey === 'publishing') newId = 5;
      else if (oldKey === 'closing') newId = 6;
      else if (oldKey === 'tec_handover') newId = 7;
      else if (oldKey === 'tec_evaluation') newId = 8;
      else if (oldKey === 'pc_determination' || oldAct === 'Determination by Procurement Committee') newId = 9;
      else if (oldKey === 'award_letter' || oldAct === 'Issue of Letter of Award') newId = 10;
      else if (oldKey === 'performance_bond') newId = 11;
      else if (oldKey === 'contract_signing' || oldAct === 'Signing of Contract') newId = 12;
      else if (oldKey === 'initiation') newId = 1;
    }

    if (newId && !mappedByNewId.has(newId)) {
      mappedByNewId.set(newId, {
        ...step,
        newId,
        expectedDate: normalizeIsoDate(step.expectedDate ?? step.date),
        actualDate: normalizeIsoDate(step.actualDate),
        weeks: step.duration !== undefined ? step.duration : step.weeks,
        overridden: newId === 6 ? false : Boolean(step.expectedOverridden ?? step.overridden)
      });
    }
  }

  return { mappedByNewId, unused };
}

function normalizeTimeScheduleInput(raw, legacyDates = {}) {
  const base = createDefaultTimeSchedule();
  const rowMap = new Map();

  const applyLegacyFallbacks = () => {
    const publishFallback = normalizeIsoDate(legacyDates.bidStartDate || legacyDates.paperNoticeDate);
    const closingFallback = normalizeIsoDate(legacyDates.bidClosingDate || legacyDates.bidOpenDate);

    if (publishFallback) {
      const r5 = rowMap.get(5) || {};
      if (!r5.date) r5.date = publishFallback;
      rowMap.set(5, r5);
    }
    if (closingFallback) {
      const r6 = rowMap.get(6) || {};
      if (!r6.date) r6.date = closingFallback;
      rowMap.set(6, r6);
    }
  };

  if (!raw || typeof raw !== 'object') {
    applyLegacyFallbacks();
    const manualDates = {
      1: rowMap.get(1)?.date || null,
      5: rowMap.get(5)?.date || null,
      6: rowMap.get(6)?.date || null
    };
    const computed = computeSchedule(TIME_SCHEDULE_ACTIVITIES, manualDates, {}, {});
    syncStepsAndActivities(base, computed, rowMap);
  } else {
    if (Array.isArray(raw.legacyUnusedSteps) && raw.legacyUnusedSteps.length > 0) {
      base.legacyUnusedSteps = raw.legacyUnusedSteps.map((s) => ({ ...s }));
    }

    if (isLegacyFourteenStepSchedule(raw)) {
      const { mappedByNewId, unused } = migrateLegacySteps(raw.steps || []);
      if (unused.length > 0 && !base.legacyUnusedSteps) {
        base.legacyUnusedSteps = unused;
      }
      TIME_SCHEDULE_ACTIVITIES.forEach((meta) => {
        const m = mappedByNewId.get(meta.id);
        rowMap.set(meta.id, {
          weeks: m && m.weeks !== undefined && m.weeks !== null && m.weeks !== ''
            ? clampWeeks(m.weeks, meta.defaultWeeks)
            : meta.defaultWeeks,
          date: m ? m.expectedDate : null,
          actualDate: m ? m.actualDate : null,
          overridden: m ? Boolean(m.overridden) : false
        });
      });
    } else {
      const incomingRows = Array.isArray(raw.activities) && raw.activities.length > 0
        ? raw.activities
        : (Array.isArray(raw.steps) ? raw.steps : []);

      const byId = new Map();
      const byKey = new Map();
      for (const r of incomingRows) {
        if (!r || typeof r !== 'object') continue;
        const idNum = Number(r.id ?? r.no);
        if (Number.isFinite(idNum)) byId.set(idNum, r);
        if (r.key) byKey.set(String(r.key), r);
      }

      TIME_SCHEDULE_ACTIVITIES.forEach((meta) => {
        const inc = byKey.get(meta.key) || byId.get(meta.id);
        const rawW = inc ? (inc.weeks !== undefined ? inc.weeks : inc.duration) : undefined;
        const weeks = clampWeeks(rawW, meta.defaultWeeks);
        const incDate = inc ? normalizeIsoDate(inc.date !== undefined ? inc.date : inc.expectedDate) : null;
        const incActual = inc ? normalizeIsoDate(inc.actualDate) : null;
        const isManual = meta.source === 'manual';
        const incOverridden = !isManual && Boolean(inc && (inc.overridden !== undefined ? inc.overridden : inc.expectedOverridden));

        rowMap.set(meta.id, {
          weeks,
          date: incDate,
          actualDate: incActual,
          overridden: incOverridden
        });
      });
    }

    applyLegacyFallbacks();

    const manualDates = {};
    const durations = {};
    const overrides = {};
    TIME_SCHEDULE_ACTIVITIES.forEach((meta) => {
      const entry = rowMap.get(meta.id) || {};
      durations[meta.id] = entry.weeks !== undefined ? entry.weeks : meta.defaultWeeks;
      if (meta.source === 'manual') {
        manualDates[meta.id] = entry.date || null;
      } else if (entry.overridden && entry.date) {
        overrides[meta.id] = entry.date;
      }
    });

    const computed = computeSchedule(TIME_SCHEDULE_ACTIVITIES, manualDates, durations, overrides);
    // Preserve incoming auto dates if manual dates were not set yet (or let computeSchedule derive cleanly)
    const computedWithPreserve = computed.map((c) => {
      if (c.date) return c;
      const existing = rowMap.get(c.id);
      if (existing && existing.date && c.source === 'auto') {
        return c;
      }
      return c;
    });
    syncStepsAndActivities(base, computedWithPreserve, rowMap);
  }

  const s6Date = base.activities.find((a) => a.id === 6)?.date || null;

  const normalizeVal = (rawVal, fallbackFrom, fallbackTo) => {
    const rawFrom = normalizeIsoDate(rawVal?.from) || normalizeIsoDate(fallbackFrom) || null;
    const rawTo = normalizeIsoDate(rawVal?.to) || normalizeIsoDate(fallbackTo) || null;
    let fromOverridden = false;
    if (rawVal && typeof rawVal === 'object' && rawVal.fromOverridden !== undefined) {
      fromOverridden = Boolean(rawVal.fromOverridden);
    } else if (rawFrom && s6Date && rawFrom !== s6Date) {
      fromOverridden = true;
    }
    const effectiveFrom = fromOverridden ? rawFrom : (s6Date || rawFrom || null);
    return {
      from: effectiveFrom,
      to: rawTo,
      fromOverridden
    };
  };

  base.bidValidity = normalizeVal(raw?.bidValidity, legacyDates.bidValidityFrom, legacyDates.bidValidityTo);
  base.bidSecurityValidity = normalizeVal(
    raw?.bidSecurityValidity,
    legacyDates.bidSecurityValidityFrom,
    legacyDates.bidSecurityValidityTo
  );

  return base;
}

/**
 * Recomputes all auto activity dates and Closing-linked Validity "From" fields.
 * Validity "To" dates remain strictly manual and are never overwritten.
 */
function recalculateTimeSchedule(inputSchedule) {
  const schedule = normalizeTimeScheduleInput(inputSchedule);
  const rowMap = new Map();
  const manualDates = {};
  const durations = {};
  const overrides = {};

  (schedule.activities || []).forEach((act) => {
    rowMap.set(act.id, act);
    durations[act.id] = clampWeeks(act.weeks, 0);
    const meta = TIME_SCHEDULE_ACTIVITIES.find((m) => m.id === act.id);
    if (meta && meta.source === 'manual') {
      manualDates[act.id] = normalizeIsoDate(act.date);
    } else if (act.overridden && act.date) {
      overrides[act.id] = normalizeIsoDate(act.date);
    }
  });

  const computed = computeSchedule(TIME_SCHEDULE_ACTIVITIES, manualDates, durations, overrides);
  syncStepsAndActivities(schedule, computed, rowMap);

  const s6Date = schedule.activities.find((a) => a.id === 6)?.date || null;

  const recalcVal = (v) => ({
    from: v && v.fromOverridden ? normalizeIsoDate(v.from) : (s6Date || null),
    to: v ? normalizeIsoDate(v.to) : null,
    fromOverridden: Boolean(v && v.fromOverridden)
  });

  schedule.bidValidity = recalcVal(schedule.bidValidity);
  schedule.bidSecurityValidity = recalcVal(schedule.bidSecurityValidity);

  return schedule;
}

/**
 * Calendar span from Initiation (activity 1) to the last activity date in weeks,
 * rounded to 1 decimal place. Returns null if Initiation or last activity date is missing.
 */
function getTotalDurationWeeks(schedule) {
  if (!schedule) return null;
  const rows = Array.isArray(schedule.activities) && schedule.activities.length > 0
    ? schedule.activities
    : (Array.isArray(schedule.steps) ? schedule.steps.map((s) => ({ id: s.no, date: s.expectedDate })) : []);

  const initDate = normalizeIsoDate(rows.find((r) => (r.id ?? r.no) === 1)?.date);
  if (!initDate) return null;

  const parallelEnds = rows
    .filter((r) => {
      const id = r.id ?? r.no;
      return id === 11 || id === 12;
    })
    .map((r) => normalizeIsoDate(r.date))
    .filter(Boolean)
    .sort();

  const lastDate = parallelEnds.length > 0
    ? parallelEnds[parallelEnds.length - 1]
    : rows
        .filter((r) => (r.id ?? r.no) > 1)
        .map((r) => normalizeIsoDate(r.date))
        .filter(Boolean)
        .sort()
        .pop() || null;

  if (!lastDate) return null;
  const days = diffDaysIso(initDate, lastDate);
  if (days === null) return null;
  return Math.round((days / 7) * 10) / 10;
}

function deriveLegacyDatesFromSchedule(schedule) {
  const norm = normalizeTimeScheduleInput(schedule);
  const byId = new Map((norm.activities || []).map((a) => [a.id, a]));
  const a1 = byId.get(1);
  const a5 = byId.get(5);
  const a6 = byId.get(6);
  const a7 = byId.get(7);

  return {
    initiationDate: a1?.date || null,
    bidStartDate: a5?.date || null,
    paperNoticeDate: a5?.date || null,
    bidClosingDate: a6?.date || null,
    bidOpenDate: a6?.date || null,
    fileSentToTecDate: a7?.actualDate || a7?.date || null
  };
}

module.exports = {
  VALIDITY_DEFAULTS,
  TIME_SCHEDULE_ACTIVITIES,
  TIME_SCHEDULE_STEPS,
  createDefaultTimeSchedule,
  normalizeIsoDate,
  formatDotDate,
  formatDisplayDate,
  addDaysIso,
  diffDaysIso,
  clampWeeks,
  computeSchedule,
  isLegacyFourteenStepSchedule,
  migrateLegacySteps,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  getTotalDurationWeeks,
  deriveLegacyDatesFromSchedule
};
