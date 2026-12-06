import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Search, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import {
  PL_CODE_REGEX,
  PL_CODE_PLACEHOLDER,
  PL_CODE_HELP_TEXT,
  normalizePlCode,
  formatPlCodeDisplay
} from '../../config/plCodeRule';

export interface TenderItemRow {
  plCode: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
}

interface MasterPlCode {
  plCode: string;
  plCodeDisplay?: string;
  description?: string;
  unit?: string;
  price?: number | null;
}

interface TenderItemsTableProps {
  items: TenderItemRow[];
  onChange: (items: TenderItemRow[]) => void;
  disabled?: boolean;
  error?: string;
  rowErrors?: Record<number, { plCode?: string; description?: string }>;
}

function PlCodeCell({
  value,
  disabled,
  error,
  onChangeValue,
  onSelectMaster
}: {
  value: string;
  disabled?: boolean;
  error?: string;
  onChangeValue: (val: string) => void;
  onSelectMaster: (item: MasterPlCode) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<MasterPlCode[]>([]);
  const [notInMaster, setNotInMaster] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(async () => {
      try {
        const q = encodeURIComponent(value.trim());
        const res = await apiFetch(`/api/pl-codes?search=${q}&limit=15`);
        if (res.ok) {
          const data = await res.json().catch(() => []);
          setResults(Array.isArray(data) ? data : []);
        }
      } catch {
        setResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [value, isOpen]);

  const checkMasterOnBlur = async (code: string) => {
    const norm = normalizePlCode(code);
    if (!norm || !PL_CODE_REGEX.test(norm)) {
      setNotInMaster(false);
      return;
    }
    try {
      const res = await apiFetch(`/api/pl-codes/${encodeURIComponent(norm)}`);
      setNotInMaster(!res.ok);
    } catch {
      setNotInMaster(false);
    }
  };

  const displayFormatted = formatPlCodeDisplay(value);

  return (
    <div className="relative" ref={wrapperRef}>
      <div className="relative">
        <input
          type="text"
          disabled={disabled}
          value={value}
          onFocus={() => !disabled && setIsOpen(true)}
          onChange={e => {
            setNotInMaster(false);
            onChangeValue(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onBlur={() => {
            const norm = normalizePlCode(value);
            if (norm !== value) onChangeValue(norm);
            checkMasterOnBlur(norm);
          }}
          placeholder={PL_CODE_PLACEHOLDER}
          maxLength={10}
          className={`w-full pl-2 pr-6 py-1.5 text-xs border rounded-md font-mono uppercase focus:outline-none focus:ring-2 ${
            error
              ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
              : notInMaster
              ? 'border-amber-400 focus:ring-amber-400 bg-amber-50/30'
              : 'border-slate-300 focus:ring-[#8B0A2B] bg-white'
          }`}
        />
        <Search className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>

      {displayFormatted && PL_CODE_REGEX.test(normalizePlCode(value)) && (
        <div className="text-[10px] font-mono text-slate-500 mt-0.5">{displayFormatted}</div>
      )}

      {notInMaster && !error && (
        <div className="text-[10px] text-amber-700 flex items-center gap-1 mt-0.5">
          <AlertTriangle className="w-3 h-3 shrink-0 text-amber-500" />
          <span>Not in master list</span>
        </div>
      )}

      {error && <p className="text-[11px] text-red-600 mt-0.5">{error}</p>}

      {isOpen && !disabled && results.length > 0 && (
        <div className="absolute left-0 mt-1 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-40 max-h-56 overflow-y-auto divide-y divide-slate-100">
          {results.map(item => (
            <button
              key={item.plCode}
              type="button"
              onMouseDown={e => {
                e.preventDefault();
                setNotInMaster(false);
                onSelectMaster(item);
                setIsOpen(false);
              }}
              className="w-full p-2 text-left text-xs hover:bg-[#FFF6E5]/80 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#8B0A2B]">
                  {item.plCodeDisplay || formatPlCodeDisplay(item.plCode)}
                </span>
                {item.unit && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {item.unit}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-700 line-clamp-2 mt-0.5">{item.description}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TenderItemsTable({
  items,
  onChange,
  disabled = false,
  error,
  rowErrors = {}
}: TenderItemsTableProps) {
  const handleAddRow = () => {
    onChange([...items, { plCode: '', description: '', quantity: '', unit: '', unitPrice: '' }]);
  };

  const handleDeleteRow = (idx: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== idx));
  };

  const handleUpdateRow = (idx: number, patch: Partial<TenderItemRow>) => {
    const next = items.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange(next);
  };

  return (
    <div className="md:col-span-2 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-medium text-slate-700">
            Tender Items &amp; PL Codes <span className="text-red-500">*</span>
          </label>
          <p className="text-[11px] text-slate-500">{PL_CODE_HELP_TEXT}</p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-[#8B0A2B] hover:bg-[#720823] shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add item
          </button>
        )}
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FFF6E5] text-[#7A5600] border-b border-[#FFE08A]">
            <tr>
              <th className="px-2.5 py-2 font-semibold w-10">#</th>
              <th className="px-2.5 py-2 font-semibold w-40">PL Code *</th>
              <th className="px-2.5 py-2 font-semibold min-w-[200px]">Description *</th>
              <th className="px-2.5 py-2 font-semibold w-24">Qty</th>
              <th className="px-2.5 py-2 font-semibold w-24">Unit</th>
              <th className="px-2.5 py-2 font-semibold w-28">Unit Price</th>
              <th className="px-2.5 py-2 font-semibold w-10 text-center"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((row, idx) => {
              const rErr = rowErrors[idx] || {};
              return (
                <tr key={idx} className="align-top">
                  <td className="px-2.5 py-2 text-slate-500 font-medium">{idx + 1}</td>
                  <td className="px-2.5 py-2">
                    <PlCodeCell
                      value={row.plCode}
                      disabled={disabled}
                      error={rErr.plCode}
                      onChangeValue={val => handleUpdateRow(idx, { plCode: val })}
                      onSelectMaster={master =>
                        handleUpdateRow(idx, {
                          plCode: master.plCode,
                          description: master.description || row.description,
                          unit: master.unit || row.unit,
                          unitPrice:
                            master.price !== undefined && master.price !== null
                              ? String(master.price)
                              : row.unitPrice
                        })
                      }
                    />
                  </td>
                  <td className="px-2.5 py-2">
                    <input
                      type="text"
                      disabled={disabled}
                      value={row.description}
                      onChange={e => handleUpdateRow(idx, { description: e.target.value })}
                      placeholder="Item description"
                      className={`w-full px-2 py-1.5 text-xs border rounded-md focus:outline-none focus:ring-2 ${
                        rErr.description
                          ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                          : 'border-slate-300 focus:ring-[#8B0A2B] bg-white'
                      }`}
                    />
                    {rErr.description && (
                      <p className="text-[11px] text-red-600 mt-0.5">{rErr.description}</p>
                    )}
                  </td>
                  <td className="px-2.5 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      disabled={disabled}
                      value={row.quantity}
                      onChange={e => handleUpdateRow(idx, { quantity: e.target.value })}
                      placeholder="Qty"
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                    />
                  </td>
                  <td className="px-2.5 py-2">
                    <input
                      type="text"
                      disabled={disabled}
                      value={row.unit}
                      onChange={e => handleUpdateRow(idx, { unit: e.target.value })}
                      placeholder="e.g. Nos"
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                    />
                  </td>
                  <td className="px-2.5 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      disabled={disabled}
                      value={row.unitPrice}
                      onChange={e => handleUpdateRow(idx, { unitPrice: e.target.value })}
                      placeholder="Optional"
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#8B0A2B]"
                    />
                  </td>
                  <td className="px-2.5 py-2 text-center">
                    {!disabled && items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(idx)}
                        className="p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50"
                        title="Delete item"
                        aria-label={`Delete item ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
