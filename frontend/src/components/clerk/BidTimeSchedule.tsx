import { useState, useMemo } from 'react';
import {
  Lock,
  Pencil,
  RotateCcw,
  FileDown,
  AlertTriangle,
  Eye,
  EyeOff
} from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { Button } from '../ui/Button';
import { apiFetch } from '../../utils/api';
import { formatDate } from '../../utils/date';
import {
  TimeScheduleData,
  TIME_SCHEDULE_STEPS,
  VALIDITY_DEFAULTS,
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  isWeekendIso
} from '../../config/timeScheduleConfig';

export interface BidTimeScheduleProps {
  tenderId?: string | null;
  tenderNumber?: string;
  description?: string;
  schedule: TimeScheduleData;
  onChange: (next: TimeScheduleData) => void;
  readOnly?: boolean;
  stepErrors?: Record<number, string>;
  orderError?: string;
}

export function BidTimeSchedule({
  tenderId,
  tenderNumber = '',
  description = '',
  schedule,
  onChange,
  readOnly = false,
  stepErrors = {},
  orderError
}: BidTimeScheduleProps) {
  const [downloadingFormat, setDownloadingFormat] = useState<'docx' | 'pdf' | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(false);

  const safeSchedule = useMemo(() => {
    return normalizeTimeScheduleInput(schedule);
  }, [schedule]);

  const stepMetaByNo = useMemo(() => {
    return new Map(TIME_SCHEDULE_STEPS.map((m) => [m.no, m]));
  }, []);

  const step6 = safeSchedule.steps.find((s) => s.no === 6);
  const closingIsWeekend = useMemo(() => {
    return isWeekendIso(step6?.expectedDate);
  }, [step6?.expectedDate]);

  const commitChange = (mutator: (draft: TimeScheduleData) => void) => {
    const cloned: TimeScheduleData = JSON.parse(JSON.stringify(safeSchedule));
    mutator(cloned);
    onChange(recalculateTimeSchedule(cloned));
  };

  const handleDurationChange = (stepNo: number, rawVal: string) => {
    let parsed = rawVal === '' ? 0 : parseInt(rawVal, 10);
    if (isNaN(parsed) || parsed < 0) parsed = 0;
    if (parsed > 52) parsed = 52;
    commitChange((draft) => {
      const target = draft.steps.find((s) => s.no === stepNo);
      if (target) target.duration = parsed;
    });
  };

  const handleApplicableToggle = (stepNo: number, checked: boolean) => {
    commitChange((draft) => {
      const target = draft.steps.find((s) => s.no === stepNo);
      if (target) {
        target.applicable = checked;
        if (!checked) {
          target.expectedDate = null;
          target.actualDate = null;
        }
      }
    });
  };

  const handleExpectedDateChange = (stepNo: number, val: string) => {
    commitChange((draft) => {
      const target = draft.steps.find((s) => s.no === stepNo);
      if (target) {
        target.expectedDate = val || null;
      }
    });
  };

  const handleToggleOverride = (stepNo: number, enable: boolean) => {
    commitChange((draft) => {
      const target = draft.steps.find((s) => s.no === stepNo);
      if (target) {
        target.expectedOverridden = enable;
      }
    });
  };

  const handleActualDateChange = (stepNo: number, val: string) => {
    commitChange((draft) => {
      const target = draft.steps.find((s) => s.no === stepNo);
      if (target) {
        target.actualDate = val || null;
        target.actualOverridden = true;
      }
    });
  };

  const handleValidityChange = (
    field: 'bidValidity' | 'bidSecurityValidity',
    patch: Partial<{ from: string | null; to: string | null; days: number; toOverridden: boolean; fromOverridden: boolean }>
  ) => {
    commitChange((draft) => {
      draft[field] = {
        ...draft[field],
        ...patch
      };
    });
  };

  const handleResetToDefaults = () => {
    const fresh = createDefaultTimeSchedule();
    // Preserve manual dates 1, 2, 5, 6 if already entered, or reset durations/overrides/validity defaults
    const manualDates = new Map(
      safeSchedule.steps
        .filter((s) => [1, 2, 5, 6].includes(s.no))
        .map((s) => [s.no, s.expectedDate])
    );
    fresh.steps.forEach((s) => {
      if (manualDates.has(s.no)) {
        s.expectedDate = manualDates.get(s.no) || null;
      }
    });
    fresh.bidValidity.days = VALIDITY_DEFAULTS.bidValidityDays;
    fresh.bidSecurityValidity.days = VALIDITY_DEFAULTS.bidSecurityValidityDays;
    onChange(recalculateTimeSchedule(fresh));
  };

  const handleDownload = async (format: 'docx' | 'pdf') => {
    setDownloadingFormat(format);
    setDownloadError(null);
    try {
      const targetId = tenderId || 'preview';
      const res = await apiFetch(`/api/tenders/${targetId}/time-schedule/download?format=${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenderNumber: tenderNumber || 'DRAFT',
          description: description || '',
          timeSchedule: safeSchedule
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Failed to generate ${format.toUpperCase()}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeNo = (tenderNumber || 'DRAFT').replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');
      a.download = `Time_Schedule_${safeNo}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setDownloadError(err.message || 'Download failed');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const formatDot = (iso: string | null | undefined) =>
    iso ? String(iso).slice(0, 10).replace(/-/g, '.') : '..........';

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500">
          Enter manual dates for steps 1, 2, 5, and 6; steps 7–12 calculate automatically.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowPreview((p) => !p)}
            leftIcon={showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            className="text-xs border-slate-300 bg-white hover:bg-slate-50"
          >
            {showPreview ? 'Hide Preview' : 'Preview'}
          </Button>
          {!readOnly && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetToDefaults}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              className="text-xs border-slate-300 bg-white hover:bg-slate-50"
            >
              Reset to defaults
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleDownload('docx')}
            isLoading={downloadingFormat === 'docx'}
            leftIcon={<FileDown className="w-3.5 h-3.5" />}
            className="text-xs border-[#8B0A2B]/40 text-[#8B0A2B] bg-white hover:bg-[#FFF6E5]"
          >
            Download Word (.docx)
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleDownload('pdf')}
            isLoading={downloadingFormat === 'pdf'}
            leftIcon={<FileDown className="w-3.5 h-3.5" />}
            className="text-xs border-slate-300 bg-white hover:bg-slate-50"
          >
            Download PDF
          </Button>
        </div>
      </div>

      {downloadError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{downloadError}</span>
        </div>
      )}

      {orderError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{orderError}</span>
        </div>
      )}

      {closingIsWeekend && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
          <span>
            Note: Step 6 (Closing of Bid) falls on a weekend ({formatDate(step6?.expectedDate)}). Please verify if this is intended.
          </span>
        </div>
      )}

      {/* 12-Row Schedule Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-xs border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-[#8B0A2B] text-white">
              <th className="py-2.5 px-3 text-left font-semibold border-r border-white/15">
                Activity
              </th>
              <th className="py-2.5 px-2.5 text-center font-semibold w-28 border-r border-white/15">
                Duration (Weeks)
              </th>
              <th className="py-2.5 px-3 text-left font-semibold w-56 border-r border-white/15">
                Expected Completion Date
              </th>
              <th className="py-2.5 px-3 text-left font-semibold w-52">
                Actual Completed Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {safeSchedule.steps.map((step) => {
              const meta = stepMetaByNo.get(step.no);
              const isManual = Boolean(meta?.isManual);
              const isOptional = Boolean(meta?.isOptional);
              const isEditableExpected = !readOnly && step.applicable && (isManual || step.expectedOverridden);
              const rowError = stepErrors[step.no];

              return (
                <tr
                  key={step.key}
                  className={`${
                    !step.applicable
                      ? 'bg-slate-50/80 text-slate-400'
                      : rowError
                        ? 'bg-red-50/30'
                        : 'hover:bg-slate-50/60'
                  }`}
                >
                  {/* Activity */}
                  <td className="py-2.5 px-3 border-r border-slate-100">
                    <div className="font-medium text-slate-800 leading-snug">
                      <span className="font-semibold text-[#8B0A2B] mr-1">{step.no}.</span>
                      {step.activity}
                    </div>
                    {isOptional && (
                      <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={step.applicable}
                          disabled={readOnly}
                          onChange={(e) => handleApplicableToggle(step.no, e.target.checked)}
                          className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                        />
                        <span>Applicable</span>
                      </label>
                    )}
                  </td>

                  {/* Duration */}
                  <td className="py-2.5 px-2.5 text-center border-r border-slate-100">
                    {!step.applicable ? (
                      <span className="text-slate-400 font-medium">-</span>
                    ) : readOnly ? (
                      <span className="font-medium text-slate-800">{step.duration}</span>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        max={52}
                        step={1}
                        value={step.duration}
                        onChange={(e) => handleDurationChange(step.no, e.target.value)}
                        className="w-16 px-2 py-1 text-center text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]/40 focus:border-[#8B0A2B]"
                      />
                    )}
                  </td>

                  {/* Expected Completion Date */}
                  <td className="py-2.5 px-3 border-r border-slate-100">
                    {!step.applicable ? (
                      <span className="text-slate-400 font-semibold">-</span>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          {isManual ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                              <Pencil className="w-2.5 h-2.5" />
                              manual
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                step.expectedOverridden
                                  ? 'bg-purple-50 text-purple-800 border-purple-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {!step.expectedOverridden && <Lock className="w-2.5 h-2.5" />}
                              {step.expectedOverridden ? 'overridden' : 'auto'}
                            </span>
                          )}

                          {!readOnly && !isManual && (
                            <button
                              type="button"
                              onClick={() => handleToggleOverride(step.no, !step.expectedOverridden)}
                              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[#8B0A2B] hover:underline ml-auto"
                            >
                              {step.expectedOverridden ? (
                                'Reset to auto'
                              ) : (
                                <>
                                  <Pencil className="w-2.5 h-2.5" />
                                  Override
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {isEditableExpected ? (
                          <DatePicker
                            value={step.expectedDate || ''}
                            onChange={(e) => handleExpectedDateChange(step.no, e.target.value)}
                            placeholder="dd/mm/yyyy"
                            error={rowError}
                          />
                        ) : (
                          <div
                            className={`py-1.5 px-2.5 rounded border text-xs font-medium ${
                              step.expectedDate
                                ? 'bg-slate-50 border-slate-200 text-slate-800'
                                : 'bg-slate-50/50 border-dashed border-slate-200 text-slate-400'
                            }`}
                          >
                            {step.expectedDate ? formatDate(step.expectedDate, '-') : '-'}
                          </div>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Actual Completed Date */}
                  <td className="py-2.5 px-3">
                    {!step.applicable ? (
                      <span className="text-slate-400 font-semibold">-</span>
                    ) : readOnly ? (
                      <span className="text-slate-700 font-medium">
                        {step.actualDate ? formatDate(step.actualDate) : '-------------------'}
                      </span>
                    ) : (
                      <DatePicker
                        value={step.actualDate || ''}
                        onChange={(e) => handleActualDateChange(step.no, e.target.value)}
                        placeholder={isManual ? 'dd/mm/yyyy' : '-------------------'}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bid Validity & Bid Security Validity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
        {/* Bid Validity Period */}
        <div className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Bid Validity Period</span>
            {!readOnly && safeSchedule.bidValidity.toOverridden && (
              <button
                type="button"
                onClick={() => handleValidityChange('bidValidity', { toOverridden: false })}
                className="text-[11px] font-medium text-[#8B0A2B] hover:underline"
              >
                Reset to auto
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {readOnly ? (
              <>
                <div>
                  <span className="block text-[10px] text-slate-500">From</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidValidity.from ? formatDate(safeSchedule.bidValidity.from) : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Validity (days)</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidValidity.days}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">To</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidValidity.to ? formatDate(safeSchedule.bidValidity.to) : '—'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <DatePicker
                  label="From"
                  value={safeSchedule.bidValidity.from || ''}
                  onChange={(e) =>
                    handleValidityChange('bidValidity', {
                      from: e.target.value || null,
                      fromOverridden: true
                    })
                  }
                />
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Validity (days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1095}
                    value={safeSchedule.bidValidity.days}
                    onChange={(e) => {
                      const d = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                      handleValidityChange('bidValidity', { days: d, toOverridden: false });
                    }}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]/30 focus:border-[#8B0A2B]"
                  />
                </div>
                <DatePicker
                  label="To"
                  value={safeSchedule.bidValidity.to || ''}
                  onChange={(e) =>
                    handleValidityChange('bidValidity', {
                      to: e.target.value || null,
                      toOverridden: Boolean(e.target.value)
                    })
                  }
                />
              </>
            )}
          </div>
        </div>

        {/* Bid Security Validity Period */}
        <div className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Bid Security Validity Period</span>
            {!readOnly && safeSchedule.bidSecurityValidity.toOverridden && (
              <button
                type="button"
                onClick={() => handleValidityChange('bidSecurityValidity', { toOverridden: false })}
                className="text-[11px] font-medium text-[#8B0A2B] hover:underline"
              >
                Reset to auto
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {readOnly ? (
              <>
                <div>
                  <span className="block text-[10px] text-slate-500">From</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidSecurityValidity.from ? formatDate(safeSchedule.bidSecurityValidity.from) : '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">Validity (days)</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidSecurityValidity.days}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500">To</span>
                  <span className="text-xs font-medium text-slate-800">
                    {safeSchedule.bidSecurityValidity.to ? formatDate(safeSchedule.bidSecurityValidity.to) : '—'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <DatePicker
                  label="From"
                  value={safeSchedule.bidSecurityValidity.from || ''}
                  onChange={(e) =>
                    handleValidityChange('bidSecurityValidity', {
                      from: e.target.value || null,
                      fromOverridden: true
                    })
                  }
                />
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Validity (days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1095}
                    value={safeSchedule.bidSecurityValidity.days}
                    onChange={(e) => {
                      const d = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                      handleValidityChange('bidSecurityValidity', { days: d, toOverridden: false });
                    }}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]/30 focus:border-[#8B0A2B]"
                  />
                </div>
                <DatePicker
                  label="To"
                  value={safeSchedule.bidSecurityValidity.to || ''}
                  onChange={(e) =>
                    handleValidityChange('bidSecurityValidity', {
                      to: e.target.value || null,
                      toOverridden: Boolean(e.target.value)
                    })
                  }
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Optional Inline Document Preview (matches borderless A4 printed layout with page border) */}
      {showPreview && (
        <div className="p-8 rounded-lg border-2 border-black bg-white shadow-inner font-serif text-black text-xs space-y-4 overflow-x-auto max-w-[794px] mx-auto">
          <div className="text-center font-bold text-sm leading-snug">
            <div>Electricity Distribution Lanka (Pvt)Ltd- Western Province South II</div>
            <div className="mt-1">Time Schedule of Bid No {tenderNumber || '....................'}</div>
          </div>

          <div className="pt-3 grid grid-cols-[120px_14px_1fr] items-start font-bold text-xs">
            <span>Bid Description</span>
            <span className="text-center">:</span>
            <span>{description || '....................'}</span>
          </div>

          <div className="pt-1 text-xs">Bid Time Schedule:</div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="align-top">
                <th className="py-1.5 px-1 text-center font-bold w-[46%]">Activity</th>
                <th className="py-1.5 px-1 text-center w-[12%]">
                  <div className="font-bold">Duration</div>
                  <div className="font-normal">(Weeks)</div>
                </th>
                <th className="py-1.5 px-1 text-center font-bold w-[22%]">
                  <div>Expected</div>
                  <div>Completion</div>
                  <div>Date</div>
                </th>
                <th className="py-1.5 px-1 text-center font-bold w-[20%]">
                  <div>Actual</div>
                  <div>Completed Date</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {safeSchedule.steps.map((s) => (
                <tr key={s.key} className="align-middle">
                  <td className="py-1.5 px-1 text-left">{`${s.no}. ${s.activity}`}</td>
                  <td className="py-1.5 px-1 text-center">
                    {s.applicable ? s.duration : '-'}
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    {!s.applicable ? '-' : (s.expectedDate || '-')}
                  </td>
                  <td className="py-1.5 px-1 text-center">
                    {!s.applicable ? '-' : (s.actualDate || '-------------------')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-2 space-y-1.5 font-bold text-xs">
            <div className="grid grid-cols-[58%_42%]">
              <span>Bid Validity Period</span>
              <span>
                From {formatDot(safeSchedule.bidValidity.from)} to {formatDot(safeSchedule.bidValidity.to)}
              </span>
            </div>
            <div className="grid grid-cols-[58%_42%]">
              <span>Bid Security Validity Period</span>
              <span>
                From {formatDot(safeSchedule.bidSecurityValidity.from)} to {formatDot(safeSchedule.bidSecurityValidity.to)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
