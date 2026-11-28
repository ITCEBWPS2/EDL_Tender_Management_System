import { useState, useMemo } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CalendarClock,
  Pencil,
  RefreshCw,
  RotateCcw,
  FileDown,
  Printer,
  AlertTriangle,
  Link2
} from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { Button } from '../ui/Button';
import { apiFetch } from '../../utils/api';
import { formatDate } from '../../utils/date';
import {
  TimeScheduleRow,
  createDefaultTimeSchedule,
  recalculateTimeSchedule,
  getBackwardDateWarnings
} from '../../config/timeScheduleConfig';

export interface BidTimeScheduleProps {
  tenderId?: string | null;
  tenderNumber?: string;
  description?: string;
  rows: TimeScheduleRow[];
  onChange: (rows: TimeScheduleRow[]) => void;
  bidValidityFrom: string;
  onBidValidityFromChange: (val: string) => void;
  bidValidityTo: string;
  onBidValidityToChange: (val: string) => void;
  bidSecurityValidityFrom: string;
  onBidSecurityValidityFromChange: (val: string) => void;
  bidSecurityValidityTo: string;
  onBidSecurityValidityToChange: (val: string) => void;
  // Existing Section 3 dates for optional one-way sync hints
  bidStartDate?: string;
  bidOpenDate?: string;
  fileSentToTecDate?: string;
  readOnly?: boolean;
  defaultExpanded?: boolean;
}

export function BidTimeSchedule({
  tenderId,
  tenderNumber = '',
  description = '',
  rows,
  onChange,
  bidValidityFrom,
  onBidValidityFromChange,
  bidValidityTo,
  onBidValidityToChange,
  bidSecurityValidityFrom,
  onBidSecurityValidityFromChange,
  bidSecurityValidityTo,
  onBidSecurityValidityToChange,
  bidStartDate = '',
  bidOpenDate = '',
  fileSentToTecDate = '',
  readOnly = false,
  defaultExpanded = true
}: BidTimeScheduleProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [downloadingFormat, setDownloadingFormat] = useState<'docx' | 'pdf' | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const effectiveRows = useMemo(() => {
    return rows && rows.length > 0 ? rows : createDefaultTimeSchedule();
  }, [rows]);

  const backwardWarnings = useMemo(() => {
    return getBackwardDateWarnings(effectiveRows);
  }, [effectiveRows]);

  const warningRowSet = useMemo(() => {
    return new Set(backwardWarnings.map((w) => w.no));
  }, [backwardWarnings]);

  const filledCount = useMemo(() => {
    return effectiveRows.filter((r) => !r.notRequired && Boolean(r.expectedDate)).length;
  }, [effectiveRows]);

  const updateRowsAndRecalculate = (nextRows: TimeScheduleRow[]) => {
    onChange(recalculateTimeSchedule(nextRows));
  };

  const handleDurationChange = (idx: number, rawVal: string) => {
    let parsed = rawVal === '' ? 0 : parseInt(rawVal, 10);
    if (isNaN(parsed) || parsed < 0) parsed = 0;
    if (parsed > 52) parsed = 52;
    const next = effectiveRows.map((r, i) =>
      i === idx ? { ...r, durationWeeks: parsed } : r
    );
    updateRowsAndRecalculate(next);
  };

  const handleExpectedDateChange = (idx: number, val: string) => {
    const next = effectiveRows.map((r, i) =>
      i === idx ? { ...r, expectedDate: val } : r
    );
    updateRowsAndRecalculate(next);
  };

  const handleActualDateChange = (idx: number, val: string) => {
    const next = effectiveRows.map((r, i) =>
      i === idx ? { ...r, actualDate: val } : r
    );
    onChange(next);
  };

  const handleToggleNotRequired = (idx: number, checked: boolean) => {
    const next = effectiveRows.map((r, i) =>
      i === idx
        ? {
            ...r,
            notRequired: checked,
            expectedDate: checked ? '' : r.expectedDate,
            isOverridden: checked ? false : r.isOverridden
          }
        : r
    );
    updateRowsAndRecalculate(next);
  };

  const handleToggleOverride = (idx: number) => {
    const next = effectiveRows.map((r, i) =>
      i === idx ? { ...r, isOverridden: !r.isOverridden } : r
    );
    updateRowsAndRecalculate(next);
  };

  const handleApplySyncDate = (rowNo: number, dateVal: string, forceOverride = false) => {
    if (!dateVal) return;
    const next = effectiveRows.map((r) => {
      if (r.no !== rowNo) return r;
      return {
        ...r,
        expectedDate: dateVal,
        notRequired: false,
        isOverridden: forceOverride ? true : r.isOverridden
      };
    });
    updateRowsAndRecalculate(next);
  };

  const handleRecalculate = () => {
    updateRowsAndRecalculate(effectiveRows);
  };

  const handleResetToDefaults = () => {
    onChange(createDefaultTimeSchedule());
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
          timeSchedule: effectiveRows,
          bidValidityFrom: bidValidityFrom || null,
          bidValidityTo: bidValidityTo || null,
          bidSecurityValidityFrom: bidSecurityValidityFrom || null,
          bidSecurityValidityTo: bidSecurityValidityTo || null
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

  const handlePrint = () => {
    const printWin = window.open('', '_blank', 'width=900,height=1000');
    if (!printWin) return;

    const escapeHtml = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const formatDot = (iso: string) => (iso ? iso.slice(0, 10).replace(/-/g, '.') : '..........');

    const rowsHtml = effectiveRows
      .map((r, idx) => {
        const dur = r.notRequired ? '-' : String(r.durationWeeks ?? 0);
        const exp = r.notRequired ? '-' : (r.expectedDate || '-');
        const act = r.actualDate ? r.actualDate : '-----';
        return `
          <tr>
            <td style="text-align:center;">${r.no || idx + 1}</td>
            <td style="text-align:left;">${escapeHtml(r.activity)}</td>
            <td style="text-align:center;">${dur}</td>
            <td style="text-align:center;">${exp}</td>
            <td style="text-align:center;">${act}</td>
          </tr>
        `;
      })
      .join('');

    printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Time Schedule - ${escapeHtml(tenderNumber || 'DRAFT')}</title>
  <style>
    @page { size: A4 portrait; margin: 20mm 22mm 20mm 25mm; }
    body { font-family: "Times New Roman", Times, serif; font-size: 12pt; color: #000; margin: 0; }
    .center-bold { text-align: center; font-weight: bold; }
    .title-sub { text-align: center; font-weight: bold; text-decoration: underline; margin-top: 4px; margin-bottom: 14px; }
    .desc { margin-bottom: 10px; line-height: 1.35; }
    .section-lbl { font-weight: bold; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 11pt; }
    th, td { border: 1px solid #000; padding: 5px 7px; vertical-align: middle; }
    th { font-weight: bold; }
    .validity { margin-top: 14px; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="center-bold">Electricity Distribution Lanka (Pvt) Ltd - Western Province South II</div>
  <div class="title-sub">Time Schedule of Bid No ${escapeHtml(tenderNumber || '....................')}</div>
  <div class="desc"><strong>Bid Description :</strong> ${escapeHtml(description || '....................')}</div>
  <div class="section-lbl">Bid Time Schedule:</div>
  <table>
    <thead>
      <tr>
        <th style="width:6%;">No.</th>
        <th style="width:47%; text-align:left;">Activity</th>
        <th style="width:13%;">Duration (Weeks)</th>
        <th style="width:17%;">Expected Completion Date</th>
        <th style="width:17%;">Actual Completed Date</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div class="validity">
    <div><strong>Bid Validity Period</strong> &nbsp;&nbsp;From ${formatDot(bidValidityFrom)} to ${formatDot(bidValidityTo)}</div>
    <div><strong>Bid Security Validity Period</strong> &nbsp;&nbsp;From ${formatDot(bidSecurityValidityFrom)} to ${formatDot(bidSecurityValidityTo)}</div>
  </div>
</body>
</html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 250);
  };

  return (
    <div className="mt-4 rounded-xl border border-[#8B0A2B]/20 bg-[#FFFDF9] overflow-hidden">
      {/* Collapsible Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#FFF6E5]/80 border-b border-[#8B0A2B]/15">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2.5 text-left group focus:outline-none"
        >
          <span className="p-1.5 rounded-lg bg-[#8B0A2B] text-white">
            <CalendarClock className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#8B0A2B]">
                Bid Time Schedule
              </span>
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                {filledCount}/{effectiveRows.filter((r) => !r.notRequired).length} scheduled
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Enter manual dates (1, 2, 5, 6); remaining milestone dates auto-calculate by duration
            </p>
          </div>
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 text-[#8B0A2B] ml-1" />
          ) : (
            <ChevronRight className="w-4 h-4 text-[#8B0A2B] ml-1" />
          )}
        </button>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRecalculate}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                className="text-xs border-slate-300 bg-white hover:bg-slate-50"
              >
                Recalculate
              </Button>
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
            </>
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
            Download Word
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
            PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="text-xs border-slate-300 bg-white hover:bg-slate-50"
          >
            Print
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 space-y-4">
          {downloadError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{downloadError}</span>
            </div>
          )}

          {backwardWarnings.length > 0 && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
              <div>
                <span className="font-semibold">Date sequence notice:</span>{' '}
                Expected date goes earlier than the preceding activity for row(s){' '}
                {backwardWarnings.map((w) => `#${w.no}`).join(', ')}. Saving is still allowed.
              </div>
            </div>
          )}

          {/* Schedule Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-[#8B0A2B] text-white">
                  <th className="py-2.5 px-2.5 text-center font-semibold w-12 border-r border-white/15">
                    No.
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold border-r border-white/15">
                    Activity
                  </th>
                  <th className="py-2.5 px-2.5 text-center font-semibold w-28 border-r border-white/15">
                    Duration (Weeks)
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold w-56 border-r border-white/15">
                    Expected Completion Date
                  </th>
                  <th className="py-2.5 px-3 text-left font-semibold w-48">
                    Actual Completed Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {effectiveRows.map((row, idx) => {
                  const isOptionalRow = row.no === 3 || row.no === 4;
                  const isBackwards = warningRowSet.has(row.no);

                  // Sync hint availability
                  let syncDateValue = '';
                  let syncLabel = '';
                  if (row.no === 5 && bidStartDate && bidStartDate !== row.expectedDate) {
                    syncDateValue = bidStartDate;
                    syncLabel = 'Use Bid Start Date';
                  } else if (row.no === 6 && bidOpenDate && bidOpenDate !== row.expectedDate) {
                    syncDateValue = bidOpenDate;
                    syncLabel = 'Use Tender Open Date';
                  } else if (row.no === 7 && fileSentToTecDate && fileSentToTecDate !== row.expectedDate) {
                    syncDateValue = fileSentToTecDate;
                    syncLabel = 'Use File Sent to BEC';
                  }

                  return (
                    <tr
                      key={row.no}
                      className={`${
                        row.notRequired
                          ? 'bg-slate-50/80 text-slate-400'
                          : isBackwards
                            ? 'bg-amber-50/40'
                            : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <td className="py-2 px-2.5 text-center font-semibold text-slate-700 border-r border-slate-100">
                        {row.no}
                      </td>

                      <td className="py-2 px-3 border-r border-slate-100">
                        <div className="font-medium text-slate-800 leading-snug">
                          {row.activity}
                        </div>
                        {isOptionalRow && (
                          <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={row.notRequired}
                              disabled={readOnly}
                              onChange={(e) => handleToggleNotRequired(idx, e.target.checked)}
                              className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
                            />
                            <span>Not required</span>
                          </label>
                        )}
                      </td>

                      <td className="py-2 px-2.5 text-center border-r border-slate-100">
                        {row.notRequired ? (
                          <span className="text-slate-400 font-medium">-</span>
                        ) : readOnly ? (
                          <span className="font-medium text-slate-800">{row.durationWeeks}</span>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={52}
                            value={row.durationWeeks}
                            onChange={(e) => handleDurationChange(idx, e.target.value)}
                            className="w-16 px-2 py-1 text-center text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]/40 focus:border-[#8B0A2B]"
                          />
                        )}
                      </td>

                      <td className="py-2 px-3 border-r border-slate-100">
                        {row.notRequired ? (
                          <span className="text-slate-400 font-semibold">-</span>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              {row.isManual ? (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold"
                                  title="Manual date entry"
                                >
                                  <Pencil className="w-2.5 h-2.5" />
                                  manual
                                </span>
                              ) : (
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                    row.isOverridden
                                      ? 'bg-purple-50 text-purple-800 border-purple-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {row.isOverridden ? 'overridden' : 'auto'}
                                </span>
                              )}

                              {!readOnly && !row.isManual && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleOverride(idx)}
                                  className="text-[10px] font-medium text-[#8B0A2B] hover:underline ml-auto"
                                >
                                  {row.isOverridden ? 'Use auto' : 'Override'}
                                </button>
                              )}
                            </div>

                            {readOnly || (!row.isManual && !row.isOverridden) ? (
                              <div
                                className={`py-1 px-2 rounded border text-xs font-medium ${
                                  row.expectedDate
                                    ? 'bg-slate-50 border-slate-200 text-slate-800'
                                    : 'bg-slate-50/50 border-dashed border-slate-200 text-slate-400'
                                }`}
                              >
                                {row.expectedDate ? formatDate(row.expectedDate, '-') : '-'}
                              </div>
                            ) : (
                              <DatePicker
                                value={row.expectedDate}
                                onChange={(e) => handleExpectedDateChange(idx, e.target.value)}
                                placeholder="dd/mm/yyyy"
                              />
                            )}

                            {!readOnly && syncDateValue && (
                              <button
                                type="button"
                                onClick={() => handleApplySyncDate(row.no, syncDateValue, !row.isManual)}
                                className="inline-flex items-center gap-1 text-[10px] text-[#8B0A2B] hover:underline font-medium"
                              >
                                <Link2 className="w-2.5 h-2.5" />
                                {syncLabel} ({formatDate(syncDateValue)})
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-2 px-3">
                        {readOnly ? (
                          <span className="text-slate-700 font-medium">
                            {row.actualDate ? formatDate(row.actualDate) : '-----'}
                          </span>
                        ) : (
                          <DatePicker
                            value={row.actualDate}
                            onChange={(e) => handleActualDateChange(idx, e.target.value)}
                            placeholder="-----"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Validity Periods below the table */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80">
            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-800">Bid Validity Period</div>
              <div className="grid grid-cols-2 gap-2">
                {readOnly ? (
                  <>
                    <div>
                      <span className="block text-[10px] text-slate-500">From</span>
                      <span className="text-xs font-medium text-slate-800">
                        {bidValidityFrom ? formatDate(bidValidityFrom) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">To</span>
                      <span className="text-xs font-medium text-slate-800">
                        {bidValidityTo ? formatDate(bidValidityTo) : '—'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <DatePicker
                      label="From"
                      value={bidValidityFrom}
                      onChange={(e) => onBidValidityFromChange(e.target.value)}
                    />
                    <DatePicker
                      label="To"
                      value={bidValidityTo}
                      onChange={(e) => onBidValidityToChange(e.target.value)}
                    />
                  </>
                )}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-800">Bid Security Validity Period</div>
              <div className="grid grid-cols-2 gap-2">
                {readOnly ? (
                  <>
                    <div>
                      <span className="block text-[10px] text-slate-500">From</span>
                      <span className="text-xs font-medium text-slate-800">
                        {bidSecurityValidityFrom ? formatDate(bidSecurityValidityFrom) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">To</span>
                      <span className="text-xs font-medium text-slate-800">
                        {bidSecurityValidityTo ? formatDate(bidSecurityValidityTo) : '—'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <DatePicker
                      label="From"
                      value={bidSecurityValidityFrom}
                      onChange={(e) => onBidSecurityValidityFromChange(e.target.value)}
                    />
                    <DatePicker
                      label="To"
                      value={bidSecurityValidityTo}
                      onChange={(e) => onBidSecurityValidityToChange(e.target.value)}
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
