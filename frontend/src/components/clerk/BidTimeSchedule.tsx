import React, { useMemo, useState } from 'react';
import { Lock, FileSpreadsheet, FileText, Printer, AlertTriangle, AlertCircle } from 'lucide-react';
import {
  TIME_SCHEDULE_STEPS,
  TimeScheduleData,
  recalculateTimeSchedule,
  formatDisplayDate,
  getTotalDurationWeeks
} from '../../config/timeScheduleConfig';
import { getStoredToken } from '../../utils/api';

interface BidTimeScheduleProps {
  tenderId?: string | null;
  tenderNumber: string;
  description: string;
  schedule: TimeScheduleData;
  onChange: (next: TimeScheduleData) => void;
  readOnly?: boolean;
  stepErrors?: Record<number, string | undefined>;
  orderError?: string;
}

export const BidTimeSchedule: React.FC<BidTimeScheduleProps> = ({
  tenderId,
  tenderNumber,
  description,
  schedule,
  onChange,
  readOnly = false,
  stepErrors = {},
  orderError
}) => {
  const [downloading, setDownloading] = useState<'xlsx' | 'pdf' | null>(null);
  const [printing, setPrinting] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const normalizedTenderNo = (tenderNumber || '').trim();
  const isTenderNoIncomplete =
    !normalizedTenderNo ||
    /\/xxxx$/i.test(normalizedTenderNo) ||
    /\/$/.test(normalizedTenderNo) ||
    normalizedTenderNo === 'WPSII/';
  const displayTenderNo = isTenderNoIncomplete ? 'WPSII/T/2026/xxxx' : normalizedTenderNo;

  const isDescriptionEmpty = !(description || '').trim();

  const step1 = schedule.steps.find((s) => s.no === 1);
  const step4 = schedule.steps.find((s) => s.no === 4);
  const step5 = schedule.steps.find((s) => s.no === 5);

  const initDate = step1?.expectedDate || null;
  const step4Date = step4?.expectedDate || null;
  const publishDate = step5?.expectedDate || null;

  const isPublishBeforeInit = Boolean(initDate && publishDate && publishDate < initDate);
  const isPublishBeforeStep4 = Boolean(step4Date && publishDate && publishDate < step4Date);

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
      errs.push('Publishing bid on newspaper date (Activity 5) is required.');
    }
    if (isPublishBeforeInit) {
      errs.push('Publishing date cannot be earlier than Initiation of Bid date.');
    }
    if (orderError) {
      errs.push(orderError);
    }
    return errs;
  }, [isTenderNoIncomplete, isDescriptionEmpty, initDate, publishDate, isPublishBeforeInit, orderError]);

  const canGenerate = validationErrors.length === 0;
  const totalWeeks = useMemo(() => getTotalDurationWeeks(schedule), [schedule]);

  const handleManualDateChange = (stepNo: number, value: string) => {
    const nextSteps = schedule.steps.map((s) =>
      s.no === stepNo ? { ...s, expectedDate: value || null } : s
    );
    onChange(recalculateTimeSchedule({ ...schedule, steps: nextSteps }));
  };

  const handleDurationChange = (stepNo: number, value: string) => {
    const parsed = Math.max(0, parseInt(value || '0', 10) || 0);
    const nextSteps = schedule.steps.map((s) =>
      s.no === stepNo ? { ...s, duration: parsed } : s
    );
    onChange(recalculateTimeSchedule({ ...schedule, steps: nextSteps }));
  };

  const handleActualDateChange = (stepNo: number, value: string) => {
    const nextSteps = schedule.steps.map((s) =>
      s.no === stepNo ? { ...s, actualDate: value || null, actualOverridden: true } : s
    );
    onChange({ ...schedule, steps: nextSteps });
  };

  const handleDownload = async (format: 'xlsx' | 'pdf') => {
    if (!canGenerate) return;
    setDownloading(format);
    setDownloadError(null);
    try {
      const idParam = tenderId || 'preview';
      const safeTenderNo = displayTenderNo.replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');
      const token = getStoredToken();
      const baseUrl = (import.meta as any).env?.VITE_API_URL || '/api';
      const res = await fetch(`${baseUrl}/tenders/${idParam}/time-schedule/download?format=${format}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          format,
          tenderNumber: displayTenderNo,
          description: description || '',
          timeSchedule: schedule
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
      const baseUrl = (import.meta as any).env?.VITE_API_URL || '/api';
      const res = await fetch(`${baseUrl}/tenders/${idParam}/time-schedule/download?format=pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          format: 'pdf',
          tenderNumber: displayTenderNo,
          description: description || '',
          timeSchedule: schedule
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
            Warning: Publishing date ({formatDisplayDate(publishDate)}) is earlier than the DPC approval date ({formatDisplayDate(step4Date)}).
          </span>
        </div>
      )}

      {/* Inline Validation Errors */}
      {validationErrors.length > 0 && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
          <ul className="list-disc list-inside space-y-0.5">
            {validationErrors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 14-Activity Schedule Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <th className="py-2.5 px-3 font-semibold">Activity</th>
              <th className="py-2.5 px-3 font-semibold text-center w-28">Duration (Weeks)</th>
              <th className="py-2.5 px-3 font-semibold text-center w-48">Expected Completion Date</th>
              <th className="py-2.5 px-3 font-semibold text-center w-44">Actual Completed Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {schedule.steps.map((step) => {
              const meta = TIME_SCHEDULE_STEPS.find((m) => m.no === step.no);
              const isManual = Boolean(meta?.isManual);
              const stepErr = stepErrors[step.no];

              return (
                <tr
                  key={step.key}
                  className={isManual ? 'bg-[#FFFDF5]' : 'bg-white hover:bg-slate-50/60'}
                >
                  <td className="py-2 px-3 text-slate-800 font-medium">
                    <span className="text-slate-400 mr-1.5">{step.no}.</span>
                    {step.activity}
                    {stepErr && <div className="text-[11px] text-red-600 mt-0.5">{stepErr}</div>}
                  </td>

                  <td className="py-2 px-3 text-center">
                    <input
                      type="number"
                      min={0}
                      value={step.duration}
                      disabled={readOnly}
                      onChange={(e) => handleDurationChange(step.no, e.target.value)}
                      className="w-16 text-center px-2 py-1 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] disabled:bg-slate-100"
                    />
                  </td>

                  <td className="py-2 px-3 text-center">
                    {isManual ? (
                      <div className="flex flex-col items-center gap-0.5">
                        <input
                          type="date"
                          value={step.expectedDate || ''}
                          min={step.no === 5 && initDate ? initDate : undefined}
                          disabled={readOnly}
                          onChange={(e) => handleManualDateChange(step.no, e.target.value)}
                          className="px-2 py-1 border border-[#8B0A2B]/40 rounded text-xs bg-white text-center focus:outline-none focus:ring-1 focus:ring-[#8B0A2B] disabled:bg-slate-100"
                        />
                        {step.expectedDate && (
                          <span className="text-[10px] text-slate-500">
                            {formatDisplayDate(step.expectedDate)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-slate-700 font-medium">
                        <Lock className="w-3 h-3 text-slate-400" />
                        <span>{step.expectedDate ? formatDisplayDate(step.expectedDate) : '—'}</span>
                      </div>
                    )}
                  </td>

                  <td className="py-2 px-3 text-center">
                    {readOnly ? (
                      <span className="text-slate-500">
                        {step.actualDate ? formatDisplayDate(step.actualDate) : '-------------------'}
                      </span>
                    ) : (
                      <input
                        type="date"
                        value={step.actualDate || ''}
                        min={initDate || undefined}
                        onChange={(e) => handleActualDateChange(step.no, e.target.value)}
                        placeholder="-------------------"
                        className="px-2 py-1 border border-slate-200 rounded text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
                      />
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold text-slate-900 border-t border-slate-300">
              <td className="py-2.5 px-3 text-right">Total Duration (Weeks)</td>
              <td className="py-2.5 px-3 text-center text-[#8B0A2B]">{totalWeeks}</td>
              <td colSpan={2} className="py-2.5 px-3 text-right text-[11px] font-normal text-slate-500">
                All dates displayed in DD/MM/YYYY
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Document Generation Actions */}
      {downloadError && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
          {downloadError}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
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
