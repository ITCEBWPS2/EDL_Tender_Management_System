import React, { useMemo, useState } from 'react';
import {
  Lock,
  Pencil,
  FileSpreadsheet,
  FileText,
  Printer,
  AlertTriangle,
  AlertCircle,
  RotateCcw
} from 'lucide-react';
import {
  TIME_SCHEDULE_ACTIVITIES,
  TimeScheduleData,
  TimeScheduleActivityRow,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  formatDisplayDate,
  formatDotDate,
  getTotalDurationWeeks,
  clampWeeks
} from '../../config/timeScheduleConfig';
import { getStoredToken } from '../../utils/api';
import { DatePicker } from '../ui/DatePicker';

interface BidTimeScheduleProps {
  tenderId?: string | null;
  tenderNumber: string;
  description: string;
  schedule: TimeScheduleData;
  onChange: (next: TimeScheduleData) => void;
  readOnly?: boolean;
  stepErrors?: Record<number, string | undefined>;
  orderError?: string;
  validityErrors?: {
    bidValidity?: string;
    bidSecurityValidity?: string;
  };
  isLegacyCompletedRecord?: boolean;
}

function getShortActivityName(id: number, fullLabel: string): string {
  if (id === 6) return 'Closing of Bid';
  return fullLabel.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
}

export const BidTimeSchedule: React.FC<BidTimeScheduleProps> = ({
  tenderId,
  tenderNumber,
  description,
  schedule,
  onChange,
  readOnly = false,
  stepErrors = {},
  orderError,
  validityErrors = {},
  isLegacyCompletedRecord = false
}) => {
  const [downloading, setDownloading] = useState<'xlsx' | 'pdf' | null>(null);
  const [printing, setPrinting] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const normalizedSchedule = useMemo(() => normalizeTimeScheduleInput(schedule), [schedule]);
  const activities = normalizedSchedule.activities || [];
  const metaById = useMemo(
    () => new Map(TIME_SCHEDULE_ACTIVITIES.map((m) => [m.id, m])),
    []
  );
  const actById = useMemo(
    () => new Map(activities.map((a) => [a.id, a])),
    [activities]
  );

  const resolveMissingSourceRow = (actId: number): { id: number; name: string } => {
    let currId: number = actId;
    const visited = new Set<number>();
    while (!visited.has(currId)) {
      visited.add(currId);
      const meta = metaById.get(currId);
      if (!meta || meta.source === 'manual') {
        const label = meta ? meta.label : `activity ${currId}`;
        return { id: currId, name: getShortActivityName(currId, label) };
      }
      const srcMeta = metaById.get(meta.source);
      const srcRow = actById.get(meta.source);
      if (srcRow?.date) {
        return {
          id: meta.source,
          name: getShortActivityName(meta.source, srcMeta?.label || `activity ${meta.source}`)
        };
      }
      if (!srcMeta || srcMeta.source === 'manual') {
        return {
          id: meta.source,
          name: getShortActivityName(meta.source, srcMeta?.label || `activity ${meta.source}`)
        };
      }
      currId = meta.source;
    }
    return { id: 1, name: 'Initiation of Bid' };
  };

  const focusRowDatePicker = (targetId: number) => {
    const desktopEl = document.getElementById(`ts-date-desktop-${targetId}`) as HTMLInputElement | null;
    const mobileEl = document.getElementById(`ts-date-mobile-${targetId}`) as HTMLInputElement | null;
    const targetEl =
      desktopEl && desktopEl.offsetParent !== null
        ? desktopEl
        : mobileEl && mobileEl.offsetParent !== null
          ? mobileEl
          : desktopEl || mobileEl;
    if (targetEl) {
      if (typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      targetEl.focus();
    }
  };

  const normalizedTenderNo = (tenderNumber || '').trim();
  const isTenderNoIncomplete =
    !normalizedTenderNo ||
    /\/xxxx$/i.test(normalizedTenderNo) ||
    /\/$/.test(normalizedTenderNo) ||
    normalizedTenderNo === 'WPSII/';
  const displayTenderNo = isTenderNoIncomplete ? 'WPSII/T/2026/xxxx' : normalizedTenderNo;

  const isDescriptionEmpty = !(description || '').trim();

  const row1 = activities.find((a) => a.id === 1);
  const row4 = activities.find((a) => a.id === 4);
  const row5 = activities.find((a) => a.id === 5);
  const row6 = activities.find((a) => a.id === 6);

  const initDate = row1?.date || null;
  const row4Date = row4?.date || null;
  const publishDate = row5?.date || null;
  const closingDate = row6?.date || null;

  const isPublishBeforeInit = Boolean(initDate && publishDate && publishDate < initDate);
  const isPublishBeforeStep4 = Boolean(row4Date && publishDate && publishDate < row4Date);
  const isClosingNotAfterPublish = Boolean(publishDate && closingDate && closingDate <= publishDate);

  const bidVal = normalizedSchedule.bidValidity;
  const secVal = normalizedSchedule.bidSecurityValidity;

  const isBidValOrderBad = Boolean(bidVal?.from && bidVal?.to && bidVal.to <= bidVal.from);
  const isSecValOrderBad = Boolean(secVal?.from && secVal?.to && secVal.to <= secVal.from);
  const isSecBeforeBidVal = Boolean(bidVal?.to && secVal?.to && secVal.to < bidVal.to);

  const validationErrors = useMemo(() => {
    const errs: string[] = [];
    if (isTenderNoIncomplete) {
      errs.push('Tender Number is incomplete (enter sequence number in Section 1).');
    }
    if (isDescriptionEmpty) {
      errs.push('Bid Description is required in Section 1.');
    }
    if (!initDate) {
      errs.push('Initiation of Bid date (Activity 1) is required.');
    }
    if (!publishDate) {
      errs.push('Publishing of Bid date (Activity 5) is required.');
    }
    if (!closingDate) {
      errs.push('Closing of Bid date (Activity 6) is required.');
    }
    if (isPublishBeforeInit) {
      errs.push('Publishing date cannot be earlier than Initiation of Bid date.');
    }
    if (isClosingNotAfterPublish) {
      errs.push('Closing of Bid date must be after Publishing of Bid date.');
    }
    if (!bidVal?.from || !bidVal?.to) {
      errs.push('Bid Validity Period (From and To) is required.');
    } else if (isBidValOrderBad) {
      errs.push('Bid Validity Period "To" date must be after "From" date.');
    }
    if (!secVal?.from || !secVal?.to) {
      errs.push('Bid Security Validity Period (From and To) is required.');
    } else if (isSecValOrderBad) {
      errs.push('Bid Security Validity Period "To" date must be after "From" date.');
    }
    if (orderError) {
      errs.push(orderError);
    }
    return errs;
  }, [
    isTenderNoIncomplete,
    isDescriptionEmpty,
    initDate,
    publishDate,
    closingDate,
    isPublishBeforeInit,
    isClosingNotAfterPublish,
    bidVal?.from,
    bidVal?.to,
    isBidValOrderBad,
    secVal?.from,
    secVal?.to,
    isSecValOrderBad,
    orderError
  ]);

  const legacyMissingWarnings = useMemo(() => {
    if (!isLegacyCompletedRecord) return [];
    const warns: string[] = [];
    if (!closingDate) warns.push('Closing of Bid date (Activity 6)');
    if (!bidVal?.from || !bidVal?.to) warns.push('Bid Validity Period');
    if (!secVal?.from || !secVal?.to) warns.push('Bid Security Validity Period');
    return warns;
  }, [isLegacyCompletedRecord, closingDate, bidVal?.from, bidVal?.to, secVal?.from, secVal?.to]);

  const canGenerate = validationErrors.length === 0;
  const totalWeeks = useMemo(() => getTotalDurationWeeks(normalizedSchedule), [normalizedSchedule]);

  const updateActivities = (updater: (rows: TimeScheduleActivityRow[]) => TimeScheduleActivityRow[]) => {
    const nextActivities = updater(activities);
    onChange(recalculateTimeSchedule({ ...normalizedSchedule, activities: nextActivities }));
  };

  const handleManualDateChange = (actId: number, value: string) => {
    updateActivities((rows) =>
      rows.map((a) => (a.id === actId ? { ...a, date: value || null } : a))
    );
  };

  const handleOverrideAutoDate = (actId: number) => {
    updateActivities((rows) =>
      rows.map((a) =>
        a.id === actId
          ? { ...a, overridden: true, source: 'manual', date: a.date || null }
          : a
      )
    );
  };

  const handleResetOverride = (actId: number) => {
    updateActivities((rows) =>
      rows.map((a) =>
        a.id === actId
          ? { ...a, overridden: false, source: 'auto' }
          : a
      )
    );
  };

  const handleDurationChange = (actId: number, value: string) => {
    const parsed = clampWeeks(value === '' ? 0 : parseInt(value, 10), 0);
    updateActivities((rows) =>
      rows.map((a) => (a.id === actId ? { ...a, weeks: parsed } : a))
    );
  };

  const handleResetAllDurations = () => {
    updateActivities((rows) =>
      rows.map((a) => {
        const meta = metaById.get(a.id);
        return { ...a, weeks: meta ? meta.defaultWeeks : a.weeks };
      })
    );
  };

  const handleActualDateChange = (actId: number, value: string) => {
    const nextActivities = activities.map((a) =>
      a.id === actId ? { ...a, actualDate: value || null } : a
    );
    const nextSteps = normalizedSchedule.steps.map((s) =>
      s.no === actId ? { ...s, actualDate: value || null, actualOverridden: Boolean(value) } : s
    );
    onChange({
      ...normalizedSchedule,
      activities: nextActivities,
      steps: nextSteps
    });
  };

  const handleValidityChange = (
    field: 'bidValidity' | 'bidSecurityValidity',
    edge: 'from' | 'to',
    value: string
  ) => {
    const current = normalizedSchedule[field] || { from: null, to: null, fromOverridden: false };
    const nextPeriod =
      edge === 'from'
        ? { ...current, from: value || null, fromOverridden: true }
        : { ...current, to: value || null };
    onChange(
      recalculateTimeSchedule({
        ...normalizedSchedule,
        [field]: nextPeriod
      })
    );
  };

  const handleResetValidityFrom = (field: 'bidValidity' | 'bidSecurityValidity') => {
    const current = normalizedSchedule[field] || { from: null, to: null, fromOverridden: false };
    onChange(
      recalculateTimeSchedule({
        ...normalizedSchedule,
        [field]: { ...current, fromOverridden: false, from: closingDate || null }
      })
    );
  };

  const handleDownload = async (format: 'xlsx' | 'pdf') => {
    if (!canGenerate) return;
    setDownloading(format);
    setDownloadError(null);
    try {
      const idParam = tenderId || 'preview';
      const safeTenderNo = displayTenderNo.replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');
      const token = getStoredToken();
      const baseUrl = (import.meta as any).env?.VITE_API_URL || '';
      const res = await fetch(`${baseUrl}/api/tenders/${idParam}/time-schedule/download?format=${format}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          format,
          tenderNumber: displayTenderNo,
          description: description || '',
          timeSchedule: normalizedSchedule
        })
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Failed to generate ${format.toUpperCase()} document.`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Time_Schedule_${safeTenderNo}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setDownloadError(err?.message || `Failed to generate ${format.toUpperCase()} document.`);
    } finally {
      setDownloading(null);
    }
  };

  const handlePrint = async () => {
    if (!canGenerate) return;
    setPrinting(true);
    setDownloadError(null);
    try {
      const idParam = tenderId || 'preview';
      const token = getStoredToken();
      const baseUrl = (import.meta as any).env?.VITE_API_URL || '';
      const res = await fetch(`${baseUrl}/api/tenders/${idParam}/time-schedule/download?format=pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          format: 'pdf',
          tenderNumber: displayTenderNo,
          description: description || '',
          timeSchedule: normalizedSchedule
        })
      });
      if (!res.ok) {
        throw new Error('Could not prepare the document for printing');
      }
      const data = await res.blob();
      const blobUrl = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = blobUrl;

      const cleanup = () => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        URL.revokeObjectURL(blobUrl);
      };

      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(cleanup, 60000);
        } catch {
          cleanup();
          window.open(blobUrl, '_blank');
        }
      };

      document.body.appendChild(iframe);
    } catch {
      setDownloadError('Could not prepare the document for printing');
    } finally {
      setPrinting(false);
    }
  };

  const renderExpectedCellContent = (act: TimeScheduleActivityRow, variant: 'desktop' | 'mobile') => {
    const meta = metaById.get(act.id);
    const isManualRow = meta?.source === 'manual';
    const isOverriddenAuto = !isManualRow && Boolean(act.overridden);
    const isMissingRequiredManual = isManualRow && !isLegacyCompletedRecord && !act.date;
    const inputId = variant === 'desktop' ? `ts-date-desktop-${act.id}` : `ts-date-mobile-${act.id}`;

    if (isManualRow || isOverriddenAuto) {
      const hasBorderErr =
        isMissingRequiredManual ||
        (act.id === 6 && isClosingNotAfterPublish) ||
        (act.id === 5 && isPublishBeforeInit);
      return (
        <div className="flex items-center justify-center gap-1.5">
          <div className={variant === 'desktop' ? 'w-[152px]' : 'w-full'}>
            <DatePicker
              id={inputId}
              value={act.date || ''}
              minDate={act.id === 5 && initDate ? initDate : undefined}
              disabled={readOnly}
              placeholder="dd/mm/yyyy"
              onChange={(e) => {
                const val = e.target.value || '';
                if (isManualRow) {
                  handleManualDateChange(act.id, val);
                } else {
                  updateActivities((rows) =>
                    rows.map((r) =>
                      r.id === act.id
                        ? { ...r, overridden: true, source: 'manual', date: val || null }
                        : r
                    )
                  );
                }
              }}
              className={`!h-[32px] !text-xs !pl-2.5 !pr-14 ${
                hasBorderErr ? '!border-red-400 !ring-1 !ring-red-100' : '!border-[#8B0A2B]/40'
              }`}
            />
          </div>
          {isOverriddenAuto && !readOnly && (
            <button
              type="button"
              onClick={() => handleResetOverride(act.id)}
              title="Reset to auto"
              aria-label="Reset to auto"
              className="p-1.5 rounded text-[#8B0A2B] hover:bg-amber-100 transition shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    // Empty auto row: source date missing -> show clickable hint, hide override
    if (!act.date) {
      const missingSrc = resolveMissingSourceRow(act.id);
      return (
        <button
          type="button"
          onClick={() => focusRowDatePicker(missingSrc.id)}
          title={`Waiting for activity ${missingSrc.id} — click to jump to ${missingSrc.name}`}
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-slate-400 hover:text-[#8B0A2B] hover:bg-slate-100 transition italic cursor-pointer text-left"
        >
          <span>Fill {missingSrc.name} first</span>
        </button>
      );
    }

    // Filled auto row: locked chip + Auto tag + pencil icon button
    return (
      <div className="inline-flex items-center gap-1.5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-medium border border-slate-200/80">
          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
          <span>{formatDisplayDate(act.date)}</span>
          <span className="px-1.5 py-0.2 rounded text-[9.5px] font-semibold bg-slate-200/80 text-slate-600 uppercase tracking-tight">
            Auto
          </span>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => handleOverrideAutoDate(act.id)}
            title="Set this date manually"
            aria-label="Set this date manually"
            className="p-1.5 rounded text-slate-500 hover:text-[#8B0A2B] hover:bg-slate-100 transition shrink-0"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const renderValidityCard = (
    title: string,
    field: 'bidValidity' | 'bidSecurityValidity',
    orderBad: boolean,
    externalError?: string
  ) => {
    const val = normalizedSchedule[field] || { from: null, to: null, fromOverridden: false };
    const fromEmpty = !val.from;
    const toEmpty = !val.to;
    const dotFrom = formatDotDate(val.from) || '..........';
    const dotTo = formatDotDate(val.to) || '..........';

    return (
      <div className="bg-[#FFFDF5] border border-amber-200 rounded-lg p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-800">{title}</span>
            {!isLegacyCompletedRecord && <span className="text-red-600 text-xs font-bold">*</span>}
          </div>
          {!readOnly && val.fromOverridden && closingDate && (
            <button
              type="button"
              onClick={() => handleResetValidityFrom(field)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8B0A2B] hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Reset to Closing
            </button>
          )}
          {!val.fromOverridden && (
            <span className="text-[10px] font-medium text-amber-700 bg-amber-100/70 px-1.5 py-0.5 rounded">
              From Closing of Bid
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">From</label>
            <DatePicker
              value={val.from || ''}
              disabled={readOnly}
              placeholder="dd/mm/yyyy"
              onChange={(e) => handleValidityChange(field, 'from', e.target.value)}
              className={`!h-[34px] !text-xs !pl-2.5 !pr-14 ${
                !isLegacyCompletedRecord && fromEmpty
                  ? '!border-red-400 !ring-1 !ring-red-100'
                  : '!border-[#8B0A2B]/40'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">To</label>
            <DatePicker
              value={val.to || ''}
              minDate={val.from || undefined}
              disabled={readOnly}
              placeholder="dd/mm/yyyy"
              onChange={(e) => handleValidityChange(field, 'to', e.target.value)}
              className={`!h-[34px] !text-xs !pl-2.5 !pr-14 ${
                orderBad || (!isLegacyCompletedRecord && toEmpty)
                  ? '!border-red-400 !ring-1 !ring-red-100'
                  : '!border-[#8B0A2B]/40'
              }`}
            />
          </div>
        </div>

        <div className="text-[11px] font-medium text-slate-700 bg-white/80 border border-amber-200/70 rounded px-2.5 py-1">
          From {dotFrom} to {dotTo}
        </div>

        {orderBad && (
          <p className="text-[11px] text-red-600 font-medium">
            &ldquo;To&rdquo; date must be after &ldquo;From&rdquo; date.
          </p>
        )}
        {!orderBad && externalError && (
          <p className="text-[11px] text-red-600 font-medium">{externalError}</p>
        )}
        {!orderBad && !externalError && !isLegacyCompletedRecord && (fromEmpty || toEmpty) && (
          <p className="text-[11px] text-red-600">
            Both From and To dates are required.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Read-only Binding Summary from Section 1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
        <div>
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
            Tender Number
          </span>
          <div className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-white border border-slate-200 text-slate-800">
            {displayTenderNo}
          </div>
        </div>
        <div className="md:col-span-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Bid Description
            </span>
            <span className="text-[10px] text-slate-400 italic">
              Auto-filled from Section 1 – Description
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-md text-xs bg-white border border-slate-200 text-slate-700 min-h-[32px] whitespace-pre-wrap">
            {(description || '').trim() || <span className="text-slate-400 italic">No description entered yet</span>}
          </div>
        </div>
      </div>

      {/* Warning if Publishing date < Activity 4 date */}
      {isPublishBeforeStep4 && !isPublishBeforeInit && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
          <span>
            Warning: Publishing date ({formatDisplayDate(publishDate)}) is earlier than Approval for draft bid document date ({formatDisplayDate(row4Date)}).
          </span>
        </div>
      )}

      {/* Optional warning for legacy completed records */}
      {legacyMissingWarnings.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
          <span>
            Legacy record notice (non-blocking): missing new schedule fields ({legacyMissingWarnings.join(', ')}).
          </span>
        </div>
      )}

      {/* Non-blocking warning if Bid Security Validity To < Bid Validity To */}
      {isSecBeforeBidVal && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
          <span>
            Warning: Bid Security Validity &ldquo;To&rdquo; date ({formatDisplayDate(secVal?.to)}) is earlier than Bid Validity &ldquo;To&rdquo; date ({formatDisplayDate(bidVal?.to)}).
          </span>
        </div>
      )}

      {/* Blocking Inline Validation Errors */}
      {!isLegacyCompletedRecord && validationErrors.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
          <ul className="list-disc list-inside space-y-0.5">
            {validationErrors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* One-line Legend + Reset Durations Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1 py-1.5 bg-slate-50/80 border border-slate-200/80 rounded-lg">
        <div className="flex flex-wrap items-center gap-2 text-slate-600">
          <span className="inline-block w-3 h-3 rounded bg-[#FFFDF5] border border-amber-300 shrink-0" />
          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
          <span>Yellow = enter manually. Grey with lock = calculated automatically from the durations.</span>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={handleResetAllDurations}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B0A2B] hover:underline shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset durations
          </button>
        )}
      </div>

      {/* 12-Activity Schedule Table (Desktop) */}
      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <th className="py-2.5 px-3 font-semibold">Activity</th>
              <th className="py-2.5 px-3 font-semibold text-center w-28">Duration (Weeks)</th>
              <th className="py-2.5 px-3 font-semibold text-center w-56">Expected Completion Date</th>
              <th className="py-2.5 px-3 font-semibold text-center w-48">Actual Completed Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {activities.map((act) => {
              const meta = metaById.get(act.id);
              const isManualRow = meta?.source === 'manual';
              const isOverriddenAuto = !isManualRow && Boolean(act.overridden);
              const isHighlighted = isManualRow || isOverriddenAuto;
              const stepErr = stepErrors[act.id];
              const isMissingRequiredManual = isManualRow && !isLegacyCompletedRecord && !act.date;
              const isInformationalDur = act.id === 5 || act.id === 6;

              return (
                <tr
                  key={act.key}
                  className={isHighlighted ? 'bg-[#FFFDF5]' : 'bg-white hover:bg-slate-50/60'}
                >
                  <td className="py-2 px-3 text-slate-800 font-medium">
                    <span className="text-slate-400 mr-1.5">{act.id}.</span>
                    {act.label}
                    {isManualRow && !isLegacyCompletedRecord && (
                      <span className="text-red-600 ml-1 font-bold">*</span>
                    )}
                    {isHighlighted && (
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                        Manual
                      </span>
                    )}
                    {stepErr && <div className="text-[11px] text-red-600 mt-0.5">{stepErr}</div>}
                    {!stepErr && isMissingRequiredManual && (
                      <div className="text-[11px] text-red-600 mt-0.5">Required date</div>
                    )}
                  </td>

                  <td className="py-2 px-3 text-center">
                    <div className="inline-flex flex-col items-center">
                      <input
                        type="number"
                        min={0}
                        max={52}
                        value={act.weeks}
                        disabled={readOnly}
                        title={
                          isInformationalDur
                            ? 'Shown for reference; this activity uses a manual date.'
                            : undefined
                        }
                        onChange={(e) => handleDurationChange(act.id, e.target.value)}
                        className="w-16 text-center px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] disabled:bg-slate-100"
                      />
                      {isInformationalDur && (
                        <span className="text-[10px] text-slate-400 mt-0.5">info</span>
                      )}
                    </div>
                  </td>

                  <td className="py-2 px-3 text-center">
                    {renderExpectedCellContent(act, 'desktop')}
                  </td>

                  <td className="py-2 px-3 text-center">
                    {readOnly ? (
                      <span className="text-slate-500">
                        {act.actualDate ? formatDisplayDate(act.actualDate) : '-'}
                      </span>
                    ) : (
                      <div className="w-[152px] mx-auto">
                        <DatePicker
                          value={act.actualDate || ''}
                          minDate={initDate || undefined}
                          placeholder="dd/mm/yyyy"
                          onChange={(e) => handleActualDateChange(act.id, e.target.value)}
                          className="!h-[32px] !text-xs !pl-2.5 !pr-14 !border-slate-200"
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 12-Activity Stacked Cards (Narrow Screens) */}
      <div className="md:hidden space-y-2.5">
        {activities.map((act) => {
          const meta = metaById.get(act.id);
          const isManualRow = meta?.source === 'manual';
          const isOverriddenAuto = !isManualRow && Boolean(act.overridden);
          const isHighlighted = isManualRow || isOverriddenAuto;
          const stepErr = stepErrors[act.id];
          const isMissingRequiredManual = isManualRow && !isLegacyCompletedRecord && !act.date;

          return (
            <div
              key={act.key}
              className={`border rounded-lg p-3 space-y-2 text-xs ${
                isHighlighted ? 'bg-[#FFFDF5] border-amber-200' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-800">
                  <span className="text-slate-400 mr-1">{act.id}.</span>
                  {act.label}
                  {isManualRow && !isLegacyCompletedRecord && (
                    <span className="text-red-600 ml-1 font-bold">*</span>
                  )}
                </div>
                {isHighlighted && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                    Manual
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Duration (Weeks)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={52}
                    value={act.weeks}
                    disabled={readOnly}
                    onChange={(e) => handleDurationChange(act.id, e.target.value)}
                    className="w-full px-2 py-1 border border-slate-200 rounded text-xs bg-white h-[32px]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Expected Date
                  </label>
                  {renderExpectedCellContent(act, 'mobile')}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                  Actual Completed Date
                </label>
                {readOnly ? (
                  <span className="text-slate-600">
                    {act.actualDate ? formatDisplayDate(act.actualDate) : '-'}
                  </span>
                ) : (
                  <DatePicker
                    value={act.actualDate || ''}
                    minDate={initDate || undefined}
                    placeholder="dd/mm/yyyy"
                    onChange={(e) => handleActualDateChange(act.id, e.target.value)}
                    className="!h-[32px] !text-xs !pl-2.5 !pr-14 !border-slate-200"
                  />
                )}
              </div>

              {(stepErr || isMissingRequiredManual) && (
                <p className="text-[11px] text-red-600">{stepErr || 'Required date'}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Two Manual Validity Period Groups (Below Table, Above Footer) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderValidityCard(
          'Bid Validity Period',
          'bidValidity',
          isBidValOrderBad,
          validityErrors?.bidValidity
        )}
        {renderValidityCard(
          'Bid Security Validity Period',
          'bidSecurityValidity',
          isSecValOrderBad,
          validityErrors?.bidSecurityValidity
        )}
      </div>

      {/* Footer Row: Total Duration (calendar span) & Date Format Note */}
      <div className="bg-slate-100 border border-slate-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-900">Total Duration (Weeks):</span>
          <span className="font-bold text-[#8B0A2B] text-sm">
            {totalWeeks !== null ? totalWeeks : '-'}
          </span>
          <span className="text-[11px] text-slate-500">
            (from Initiation to last activity)
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          All dates displayed in DD/MM/YYYY
        </span>
      </div>

      {/* Document Generation Actions */}
      {downloadError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
          {downloadError}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button
          type="button"
          disabled={!canGenerate || downloading !== null || printing}
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Printer className="w-4 h-4 text-slate-600" />
          {printing ? 'Preparing Print...' : 'Print'}
        </button>
        <button
          type="button"
          disabled={!canGenerate || downloading !== null || printing}
          onClick={() => handleDownload('pdf')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FileText className="w-4 h-4 text-red-600" />
          {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
        </button>
        <button
          type="button"
          disabled={!canGenerate || downloading !== null || printing}
          onClick={() => handleDownload('xlsx')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#8B0A2B] text-white hover:bg-[#700822] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4" />
          {downloading === 'xlsx' ? 'Generating Excel...' : 'Generate Time Schedule'}
        </button>
      </div>
    </div>
  );
};
