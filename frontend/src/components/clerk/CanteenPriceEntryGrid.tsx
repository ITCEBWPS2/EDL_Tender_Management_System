import React, { useMemo, useRef, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import {
  CanteenItem,
  CanteenPricesMap,
  computeCanteenApplicantTotal,
  getCanteenBidderKey,
  parseCanteenPriceCell,
  splitBidderNameAddress
} from '../../config/canteenItemsData';

interface CanteenPriceEntryGridProps {
  bidders: any[];
  items: CanteenItem[];
  prices: CanteenPricesMap;
  onChangePrices: (nextPrices: CanteenPricesMap) => void;
  showTotalRow: boolean;
  onToggleTotalRow: (checked: boolean) => void;
}

export const CanteenPriceEntryGrid: React.FC<CanteenPriceEntryGridProps> = ({
  bidders,
  items,
  prices,
  onChangePrices,
  showTotalRow,
  onToggleTotalRow
}) => {
  const [activeSetIdx, setActiveSetIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithValue, setOnlyWithValue] = useState(false);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const totalSets = Math.max(1, Math.ceil(Math.max(bidders.length, 1) / 3));
  const safeSetIdx = Math.min(activeSetIdx, totalSets - 1);
  const baseIdx = safeSetIdx * 3;

  const setApplicants = useMemo(() => {
    const slice = bidders.slice(baseIdx, baseIdx + 3);
    return slice.map((bidder, localIdx) => {
      const globalIdx = baseIdx + localIdx;
      const appNum = String(globalIdx + 1).padStart(2, '0');
      const key = getCanteenBidderKey(bidder, globalIdx);
      const { name } = splitBidderNameAddress(bidder);
      const bidderMap = (prices && prices[key]) || {};
      let enteredCount = 0;
      for (const it of items) {
        const cell = bidderMap[String(it.sn)] ?? (bidderMap as any)[it.sn];
        if (cell && String(cell.raw || '').trim() !== '') {
          enteredCount += 1;
        }
      }
      return {
        globalIdx,
        localIdx,
        appNum,
        key,
        name,
        enteredCount
      };
    });
  }, [bidders, baseIdx, prices, items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (q) {
        const matchNo = String(item.sn).includes(q);
        const matchDesc = item.description.toLowerCase().includes(q);
        if (!matchNo && !matchDesc) return false;
      }
      if (onlyWithValue) {
        const hasAny = setApplicants.some((app) => {
          const cell = prices?.[app.key]?.[String(item.sn)];
          return cell && String(cell.raw || '').trim() !== '';
        });
        if (!hasAny) return false;
      }
      return true;
    });
  }, [items, searchQuery, onlyWithValue, setApplicants, prices]);

  const setCellRaw = (bidderKey: string, itemSn: number, rawValue: string, formatOnSave: boolean) => {
    const nextPrices: CanteenPricesMap = { ...(prices || {}) };
    const bidderMap = { ...(nextPrices[bidderKey] || {}) };
    if (rawValue === '') {
      delete bidderMap[String(itemSn)];
    } else if (formatOnSave) {
      const parsed = parseCanteenPriceCell(rawValue);
      if (parsed.raw === '') {
        delete bidderMap[String(itemSn)];
      } else {
        bidderMap[String(itemSn)] = parsed.isNumeric
          ? { raw: parsed.raw, value: parsed.value }
          : { raw: parsed.raw };
      }
    } else {
      const parsed = parseCanteenPriceCell(rawValue);
      bidderMap[String(itemSn)] = parsed.isNumeric
        ? { raw: rawValue, value: parsed.value }
        : { raw: rawValue };
    }
    nextPrices[bidderKey] = bidderMap;
    onChangePrices(nextPrices);
  };

  const focusCell = (rowIdx: number, colIdx: number) => {
    const refKey = `${rowIdx}:${colIdx}`;
    const el = inputRefs.current[refKey];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      if (rowIdx + 1 < filteredItems.length) {
        focusCell(rowIdx + 1, colIdx);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (rowIdx - 1 >= 0) {
        focusCell(rowIdx - 1, colIdx);
      }
    }
  };

  const handlePaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    startRowIdx: number,
    startColIdx: number
  ) => {
    const clip = e.clipboardData.getData('text/plain');
    if (!clip || (!clip.includes('\n') && !clip.includes('\r') && !clip.includes('\t'))) {
      return;
    }
    e.preventDefault();
    const lines = clip.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    if (lines.length > 1 && lines[lines.length - 1] === '') {
      lines.pop();
    }

    const startItem = filteredItems[startRowIdx];
    if (!startItem) return;
    const masterStartIdx = items.findIndex((it) => it.sn === startItem.sn);
    if (masterStartIdx === -1) return;

    const nextPrices: CanteenPricesMap = { ...(prices || {}) };
    for (let rOff = 0; rOff < lines.length; rOff++) {
      const targetItem = items[masterStartIdx + rOff];
      if (!targetItem) break; // ignore extra rows beyond item 102
      const cols = lines[rOff].split('\t');
      for (let cOff = 0; cOff < cols.length; cOff++) {
        const targetApp = setApplicants[startColIdx + cOff];
        if (!targetApp) break;
        const bidderMap = { ...(nextPrices[targetApp.key] || {}) };
        const parsed = parseCanteenPriceCell(cols[cOff]);
        if (parsed.raw === '') {
          delete bidderMap[String(targetItem.sn)];
        } else {
          bidderMap[String(targetItem.sn)] = parsed.isNumeric
            ? { raw: parsed.raw, value: parsed.value }
            : { raw: parsed.raw };
        }
        nextPrices[targetApp.key] = bidderMap;
      }
    }
    onChangePrices(nextPrices);
  };

  const handleClearApplicant = (appKey: string, appNum: string) => {
    if (!window.confirm(`Clear all entered prices for Applicant ${appNum}?`)) return;
    const nextPrices: CanteenPricesMap = { ...(prices || {}) };
    delete nextPrices[appKey];
    onChangePrices(nextPrices);
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
            PRICE ENTRY ({items.length} Items)
          </label>
          <p className="text-[11px] text-slate-500">
            Enter numeric Rs. values or short text (e.g. N/A). Supports Excel paste and Arrow/Enter navigation.
          </p>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
          <input
            type="checkbox"
            checked={showTotalRow}
            onChange={(e) => onToggleTotalRow(e.target.checked)}
            className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
          />
          <span>Show total row</span>
        </label>
      </div>

      {totalSets > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: totalSets }).map((_, idx) => {
            const s1 = String(idx * 3 + 1).padStart(2, '0');
            const s2 = String(Math.min((idx + 1) * 3, bidders.length)).padStart(2, '0');
            const isActive = idx === safeSetIdx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveSetIdx(idx)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                  isActive
                    ? 'bg-[#8B0A2B] text-white border-[#8B0A2B]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Page set {idx + 1} ({s1}-{s2})
              </button>
            );
          })}
        </div>
      )}

      {/* Search & Filter Tools */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Jump to item no. or Sinhala text..."
            className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-[#8B0A2B]"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyWithValue}
            onChange={(e) => setOnlyWithValue(e.target.checked)}
            className="rounded border-slate-300 text-[#8B0A2B] focus:ring-[#8B0A2B]"
          />
          <span>Show only rows with a value</span>
        </label>
      </div>

      {/* Per-applicant entered counters & Clear */}
      <div className="flex flex-wrap gap-2">
        {setApplicants.map((app) => (
          <div
            key={app.key}
            className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-[10.5px]"
          >
            <span className="font-semibold text-slate-700">
              App {app.appNum}: <span className="text-[#8B0A2B]">{app.enteredCount} / {items.length}</span>
            </span>
            <button
              type="button"
              onClick={() => handleClearApplicant(app.key, app.appNum)}
              disabled={app.enteredCount === 0}
              title={`Clear Applicant ${app.appNum}'s prices`}
              className="inline-flex items-center gap-0.5 text-slate-500 hover:text-red-600 disabled:opacity-30 font-medium"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>
        ))}
      </div>

      {/* Spreadsheet Grid */}
      <div className="max-h-[420px] overflow-auto border border-slate-300 rounded-lg bg-white shadow-inner">
        <table className="w-full border-collapse text-[11px]">
          <thead className="bg-slate-100 sticky top-0 z-20 text-slate-700">
            <tr>
              <th className="sticky left-0 z-30 bg-slate-100 border-b border-r border-slate-300 px-1.5 py-1.5 text-center font-bold w-10">
                No
              </th>
              <th className="sticky left-10 z-30 bg-slate-100 border-b border-r border-slate-300 px-2 py-1.5 text-left font-bold min-w-[155px] max-w-[175px]">
                Description
              </th>
              <th className="border-b border-r border-slate-300 px-1.5 py-1.5 text-center font-bold w-20">
                Qty
              </th>
              {setApplicants.map((app) => (
                <th
                  key={app.key}
                  className="border-b border-r last:border-r-0 border-slate-300 px-1.5 py-1 text-center font-bold min-w-[105px]"
                >
                  <div>Applicant {app.appNum}</div>
                  {app.name && (
                    <div className="text-[9.5px] font-normal text-slate-500 truncate max-w-[100px] mx-auto" title={app.name}>
                      {app.name}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item, rowIdx) => (
              <tr key={item.sn} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                <td className="sticky left-0 z-10 bg-inherit border-b border-r border-slate-200 px-1.5 py-1 text-center font-semibold text-slate-600">
                  {item.sn}
                </td>
                <td
                  className="sticky left-10 z-10 bg-inherit border-b border-r border-slate-200 px-2 py-1 text-left text-slate-800 max-w-[175px] truncate"
                  title={item.description}
                >
                  {item.description}
                </td>
                <td
                  className="border-b border-r border-slate-200 px-1.5 py-1 text-center text-slate-500 max-w-[90px] truncate"
                  title={item.qty || ''}
                >
                  {item.qty || ''}
                </td>
                {setApplicants.map((app, colIdx) => {
                  const cell = prices?.[app.key]?.[String(item.sn)];
                  const rawVal = cell?.raw ?? '';
                  const isNegative = typeof cell?.value === 'number' && cell.value < 0;
                  return (
                    <td
                      key={app.key}
                      className="border-b border-r last:border-r-0 border-slate-200 p-0.5"
                    >
                      <input
                        ref={(el) => {
                          inputRefs.current[`${rowIdx}:${colIdx}`] = el;
                        }}
                        type="text"
                        value={rawVal}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setCellRaw(app.key, item.sn, e.target.value, false)}
                        onBlur={(e) => setCellRaw(app.key, item.sn, e.target.value, true)}
                        onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                        onPaste={(e) => handlePaste(e, rowIdx, colIdx)}
                        title={isNegative ? 'Negative numbers are not allowed' : ''}
                        placeholder=""
                        className={`w-full px-1.5 py-1 rounded text-[11px] text-right focus:outline-none focus:ring-1 ${
                          isNegative
                            ? 'border border-red-500 bg-red-50 text-red-700 focus:ring-red-500'
                            : 'border border-transparent hover:border-slate-300 focus:border-[#8B0A2B] focus:ring-[#8B0A2B] bg-transparent focus:bg-white'
                        }`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
            {filteredItems.length === 0 && (
              <tr>
                <td colSpan={3 + setApplicants.length} className="p-4 text-center text-slate-400">
                  No matching items found.
                </td>
              </tr>
            )}
          </tbody>
          {showTotalRow && (
            <tfoot className="bg-slate-100 sticky bottom-0 z-20 font-bold text-slate-800 border-t-2 border-slate-300">
              <tr>
                <td className="sticky left-0 z-30 bg-slate-100 border-r border-slate-300 px-1.5 py-1.5" />
                <td className="sticky left-10 z-30 bg-slate-100 border-r border-slate-300 px-2 py-1.5 text-left">
                  Total
                </td>
                <td className="border-r border-slate-300 px-1.5 py-1.5" />
                {setApplicants.map((app) => (
                  <td
                    key={app.key}
                    className="border-r last:border-r-0 border-slate-300 px-2 py-1.5 text-right font-mono"
                  >
                    {computeCanteenApplicantTotal(prices, app.key, items) || '0.00'}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
