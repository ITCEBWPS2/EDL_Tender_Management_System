import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Search, AlertTriangle, RotateCcw } from 'lucide-react';
import { apiFetch } from '../../utils/api';
import { AmountInput } from '../common/AmountInput';
import { formatMoneyFixed2, normalizeStoredNumericOnBlur } from '../../utils/amountFormat';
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
  unitPrice: string;
  // Preserved silently for legacy records (never shown or edited in Section 1):
  quantity?: string;
  unit?: string;
  // Transient UI-only catalogue metadata:
  cataloguePlCode?: string;
  catalogueDescription?: string;
  catalogueUnitPrice?: string;
  isFromCatalogue?: boolean;
}

export interface MasterPlCode {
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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const cleanQ = query.trim();
  if (!cleanQ || !text) return <>{text}</>;
  const tokens = cleanQ.split(/\s+/).filter(Boolean);
  const spacedNorm = formatPlCodeDisplay(normalizePlCode(cleanQ));
  const patterns = Array.from(
    new Set([cleanQ, normalizePlCode(cleanQ), spacedNorm, ...tokens].filter(Boolean))
  ).map(escapeRegExp);
  if (patterns.length === 0) return <>{text}</>;
  const regex = new RegExp(`(${patterns.join('|')})`, 'ig');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-amber-200/80 text-slate-900 rounded px-0.5">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function PlCodeCombobox({
  value,
  disabled,
  error,
  duplicateCodes,
  onChangeValue,
  onSelectMaster,
  onManualValidCode
}: {
  value: string;
  disabled?: boolean;
  error?: string;
  duplicateCodes: Set<string>;
  onChangeValue: (val: string) => void;
  onSelectMaster: (item: MasterPlCode) => void;
  onManualValidCode: (code: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<MasterPlCode[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [notInCatalogue, setNotInCatalogue] = useState(false);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 380
  });

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const activeOptionRef = useRef<HTMLButtonElement | null>(null);
  const requestSeqRef = useRef<number>(0);
  const skipNextBlurCheckRef = useRef<boolean>(false);

  const updatePopupPosition = useCallback(() => {
    const anchor = inputRef.current || wrapperRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.max(rect.width, 380);
    const panelH = popupRef.current?.offsetHeight || 260;

    let top = rect.bottom + 4;
    if (rect.bottom + panelH + 8 > window.innerHeight && rect.top > panelH + 8) {
      top = Math.max(8, rect.top - panelH - 4);
    }
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPopupPos({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePopupPosition();
  }, [isOpen, results.length, isSearching, updatePopupPosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(target) &&
        (!popupRef.current || !popupRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('scroll', updatePopupPosition, true);
    window.addEventListener('resize', updatePopupPosition);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('scroll', updatePopupPosition, true);
      window.removeEventListener('resize', updatePopupPosition);
    };
  }, [isOpen, updatePopupPosition]);

  useEffect(() => {
    if (!isOpen || disabled) return;
    const reqId = ++requestSeqRef.current;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      const q = encodeURIComponent(value.trim());
      const endpoint = `/api/pl-codes?search=${q}&limit=20`;
      try {
        const res = await apiFetch(endpoint);
        if (requestSeqRef.current !== reqId) return;
        const data = res.ok ? await res.json().catch(() => []) : [];
        const list = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
        if ((import.meta as any).env?.DEV) {
          console.debug('[PL Code Search]', endpoint, { status: res.status, count: list.length });
        }
        setResults(list);
        setActiveIndex(list.length > 0 ? 0 : -1);
      } catch (err) {
        if ((import.meta as any).env?.DEV) {
          console.debug('[PL Code Search] error', endpoint, err);
        }
        if (requestSeqRef.current === reqId) {
          setResults([]);
          setActiveIndex(-1);
        }
      } finally {
        if (requestSeqRef.current === reqId) {
          setIsSearching(false);
        }
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [value, isOpen, disabled]);

  useEffect(() => {
    if (activeIndex >= 0 && activeOptionRef.current?.scrollIntoView) {
      activeOptionRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const checkMasterOnBlur = async (code: string) => {
    if (skipNextBlurCheckRef.current) {
      skipNextBlurCheckRef.current = false;
      return;
    }
    const norm = normalizePlCode(code);
    if (!norm || !PL_CODE_REGEX.test(norm)) {
      setNotInCatalogue(false);
      return;
    }
    try {
      const res = await apiFetch(`/api/pl-codes/${encodeURIComponent(norm)}`);
      if (res.ok) {
        const item = await res.json().catch(() => null);
        if (item && item.plCode) {
          setNotInCatalogue(false);
          onSelectMaster(item);
          return;
        }
      }
      setNotInCatalogue(true);
      onManualValidCode(norm);
    } catch {
      setNotInCatalogue(false);
    }
  };

  const handleChooseOption = (item: MasterPlCode) => {
    const normCode = normalizePlCode(item.plCode);
    skipNextBlurCheckRef.current = true;
    setNotInCatalogue(false);
    setIsOpen(false);
    onSelectMaster({ ...item, plCode: normCode });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1 < results.length ? prev + 1 : 0));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && results.length > 0) {
        setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : results.length - 1));
      }
    } else if (e.key === 'Enter') {
      if (isOpen && activeIndex >= 0 && results[activeIndex]) {
        const chosen = results[activeIndex];
        if (!duplicateCodes.has(normalizePlCode(chosen.plCode))) {
          e.preventDefault();
          handleChooseOption(chosen);
        }
      } else {
        const norm = normalizePlCode(value);
        if (PL_CODE_REGEX.test(norm)) {
          e.preventDefault();
          if (norm !== value) onChangeValue(norm);
          setIsOpen(false);
          checkMasterOnBlur(norm);
        }
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    }
  };

  const normCurrent = normalizePlCode(value);
  const displayFormatted = formatPlCodeDisplay(normCurrent);
  const isDuplicate = Boolean(normCurrent && PL_CODE_REGEX.test(normCurrent) && duplicateCodes.has(normCurrent));
  const activeError = error || (isDuplicate ? 'PL code already added' : undefined);

  return (
    <div className="relative" ref={wrapperRef}>
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          disabled={disabled}
          value={value}
          onFocus={() => !disabled && setIsOpen(true)}
          onChange={(e) => {
            setNotInCatalogue(false);
            onChangeValue(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            const norm = normalizePlCode(value);
            if (PL_CODE_REGEX.test(norm) && norm !== value) {
              onChangeValue(norm);
            }
            checkMasterOnBlur(norm);
          }}
          placeholder={`${PL_CODE_PLACEHOLDER} or search...`}
          className={`w-full pl-8 pr-2.5 py-1.5 text-xs border rounded-md focus:outline-none focus:ring-2 ${
            activeError
              ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
              : notInCatalogue
                ? 'border-amber-400 focus:ring-amber-400 bg-amber-50/30'
                : 'border-slate-300 focus:ring-[#8B0A2B] bg-white'
          }`}
        />
      </div>

      {displayFormatted && PL_CODE_REGEX.test(normCurrent) && (
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[10.5px] font-mono font-semibold text-slate-600">{displayFormatted}</span>
          {notInCatalogue && !activeError && (
            <span className="text-[10.5px] text-amber-700 inline-flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 shrink-0 text-amber-500" />
              Not in catalogue
            </span>
          )}
        </div>
      )}

      {activeError && <p className="text-[11px] text-red-600 mt-0.5">{activeError}</p>}

      {isOpen && !disabled && typeof document !== 'undefined' && createPortal(
        <div
          ref={popupRef}
          role="listbox"
          style={{
            position: 'fixed',
            top: popupPos.top,
            left: popupPos.left,
            width: popupPos.width,
            zIndex: 9999
          }}
          className="bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {isSearching && results.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500 italic">Searching...</div>
            ) : !isSearching && results.length === 0 ? (
              <div className="px-3 py-3 text-xs text-slate-500">No matching PL code</div>
            ) : (
              results.map((item, idx) => {
                const codeStr = item.plCodeDisplay || formatPlCodeDisplay(item.plCode);
                const formattedPrice = formatMoneyFixed2(item.price);
                const isDupOption = duplicateCodes.has(normalizePlCode(item.plCode));
                const isHighlighted = idx === activeIndex;
                return (
                  <button
                    key={item.plCode}
                    ref={(el) => {
                      if (isHighlighted) activeOptionRef.current = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    disabled={isDupOption}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (!isDupOption) handleChooseOption(item);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs transition-colors flex items-start justify-between gap-3 ${
                      isDupOption
                        ? 'opacity-50 cursor-not-allowed bg-slate-50'
                        : isHighlighted
                          ? 'bg-[#FFF6E5]'
                          : 'hover:bg-[#FFF6E5]/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono font-bold text-[#8B0A2B] whitespace-nowrap shrink-0">
                          <HighlightText text={codeStr} query={value} />
                        </span>
                        <span className="text-slate-700 truncate">
                          <HighlightText text={item.description || ''} query={value} />
                        </span>
                      </div>
                      {isDupOption && (
                        <span className="text-[10px] text-red-600 font-medium">Already added</span>
                      )}
                    </div>
                    {formattedPrice && (
                      <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap shrink-0">
                        {formattedPrice}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[10.5px] text-slate-500">
            Not in the catalogue? Type the full code and press Enter to add it manually
          </div>
        </div>,
        document.body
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
    onChange([...items, { plCode: '', description: '', unitPrice: '' }]);
  };

  const handleDeleteRow = (idx: number) => {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== idx));
  };

  const handleUpdateRow = (idx: number, patch: Partial<TenderItemRow>) => {
    const next = items.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange(next);
  };

  const handleSelectCatalogueItem = (idx: number, master: MasterPlCode) => {
    const row = items[idx];
    const catCode = normalizePlCode(master.plCode);
    const catDesc = String(master.description || '').trim();
    const catPrice =
      master.price !== undefined && master.price !== null
        ? normalizeStoredNumericOnBlur(master.price)
        : '';

    const prevNormCode = normalizePlCode(row.plCode);
    const isCodeChange = prevNormCode !== catCode;
    const wasEditedFromCat = row.isFromCatalogue
      ? row.description !== (row.catalogueDescription || '') ||
        normalizeStoredNumericOnBlur(row.unitPrice) !==
          normalizeStoredNumericOnBlur(row.catalogueUnitPrice || '')
      : Boolean(row.description.trim() || row.unitPrice.trim());

    let replaceFields = true;
    if (isCodeChange && wasEditedFromCat && typeof window !== 'undefined' && typeof window.confirm === 'function') {
      replaceFields = window.confirm('Replace description and price with the catalogue values?');
    }

    handleUpdateRow(idx, {
      plCode: catCode,
      description: replaceFields ? catDesc : row.description,
      unitPrice: replaceFields ? catPrice : row.unitPrice,
      cataloguePlCode: catCode,
      catalogueDescription: catDesc,
      catalogueUnitPrice: catPrice,
      isFromCatalogue: true
    });
  };

  const handleResetToCatalogue = (idx: number) => {
    const row = items[idx];
    if (!row.isFromCatalogue) return;
    handleUpdateRow(idx, {
      description: row.catalogueDescription || '',
      unitPrice: row.catalogueUnitPrice || ''
    });
  };

  const isEditedSinceCatalogue = (row: TenderItemRow) =>
    Boolean(
      row.isFromCatalogue &&
        (row.description !== (row.catalogueDescription || '') ||
          normalizeStoredNumericOnBlur(row.unitPrice) !==
            normalizeStoredNumericOnBlur(row.catalogueUnitPrice || ''))
    );

  const getOtherCodesSet = (currentIdx: number) => {
    const set = new Set<string>();
    items.forEach((r, i) => {
      if (i === currentIdx) return;
      const n = normalizePlCode(r.plCode);
      if (n && PL_CODE_REGEX.test(n)) set.add(n);
    });
    return set;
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

      {/* Responsive 3-Column Table (>= 700px table, < 700px stacked cards) */}
      <div className="border border-slate-200 rounded-lg bg-white overflow-x-auto">
        <table className="w-full text-xs text-left block min-[700px]:table">
          <thead className="hidden min-[700px]:table-header-group bg-[#FFF6E5] text-[#7A5600] border-b border-[#FFE08A]">
            <tr>
              <th className="px-2.5 py-2 font-semibold w-10">#</th>
              <th className="px-2.5 py-2 font-semibold min-w-[240px] w-[260px]">PL Code *</th>
              <th className="px-2.5 py-2 font-semibold">Description *</th>
              <th className="px-2.5 py-2 font-semibold w-[155px] text-right">Unit Price</th>
              <th className="px-2.5 py-2 font-semibold w-10 text-center"></th>
            </tr>
          </thead>
          <tbody className="block min-[700px]:table-row-group divide-y divide-slate-200 min-[700px]:divide-slate-100">
            {items.map((row, idx) => {
              const rErr = rowErrors[idx] || {};
              const editedCat = isEditedSinceCatalogue(row);
              const dupSet = getOtherCodesSet(idx);
              return (
                <tr
                  key={idx}
                  className="block min-[700px]:table-row p-3 min-[700px]:p-0 space-y-2.5 min-[700px]:space-y-0 align-top"
                >
                  <td className="flex items-center justify-between min-[700px]:table-cell px-0 min-[700px]:px-2.5 py-0 min-[700px]:py-2 text-slate-500 font-medium">
                    <span className="min-[700px]:hidden font-bold text-[#7A5600] bg-[#FFF6E5] px-2 py-0.5 rounded">
                      Item #{idx + 1}
                    </span>
                    <span className="hidden min-[700px]:inline">{idx + 1}</span>
                    {!disabled && items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(idx)}
                        className="min-[700px]:hidden p-1 text-red-500 hover:text-red-700 rounded hover:bg-red-50"
                        title="Delete item"
                        aria-label={`Delete item ${idx + 1} mobile`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                  <td className="block min-[700px]:table-cell px-0 min-[700px]:px-2.5 py-0 min-[700px]:py-2 min-[700px]:min-w-[240px] min-[700px]:w-[260px]">
                    <span className="min-[700px]:hidden block text-[11px] font-semibold text-slate-600 mb-1">
                      PL Code *
                    </span>
                    <PlCodeCombobox
                      value={row.plCode}
                      disabled={disabled}
                      error={rErr.plCode}
                      duplicateCodes={dupSet}
                      onChangeValue={(val) =>
                        handleUpdateRow(idx, {
                          plCode: val,
                          ...(row.isFromCatalogue && normalizePlCode(val) !== row.cataloguePlCode
                            ? { isFromCatalogue: false }
                            : {})
                        })
                      }
                      onSelectMaster={(master) => handleSelectCatalogueItem(idx, master)}
                      onManualValidCode={() =>
                        handleUpdateRow(idx, { isFromCatalogue: false })
                      }
                    />
                  </td>
                  <td className="block min-[700px]:table-cell px-0 min-[700px]:px-2.5 py-0 min-[700px]:py-2">
                    <span className="min-[700px]:hidden block text-[11px] font-semibold text-slate-600 mb-1">
                      Description *
                    </span>
                    <input
                      type="text"
                      disabled={disabled}
                      value={row.description}
                      onChange={(e) => handleUpdateRow(idx, { description: e.target.value })}
                      placeholder="Item description"
                      className={`w-full px-2.5 py-1.5 text-xs border rounded-md focus:outline-none focus:ring-2 ${
                        rErr.description
                          ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                          : 'border-slate-300 focus:ring-[#8B0A2B] bg-white'
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {rErr.description && (
                        <span className="text-[11px] text-red-600">{rErr.description}</span>
                      )}
                      {row.isFromCatalogue && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-[#7A5600] border border-[#FFE08A] font-medium">
                          From catalogue
                        </span>
                      )}
                      {editedCat && !disabled && (
                        <button
                          type="button"
                          onClick={() => handleResetToCatalogue(idx)}
                          className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8B0A2B] hover:underline"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reset to catalogue
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="block min-[700px]:table-cell px-0 min-[700px]:px-2.5 py-0 min-[700px]:py-2 min-[700px]:w-[155px]">
                    <span className="min-[700px]:hidden block text-[11px] font-semibold text-slate-600 mb-1">
                      Unit Price
                    </span>
                    <div className="relative flex items-center">
                      <AmountInput
                        formatDecimalsOnBlur
                        disabled={disabled}
                        value={row.unitPrice || ''}
                        onValueChange={(raw) => handleUpdateRow(idx, { unitPrice: raw })}
                        placeholder="Optional"
                        className="w-full pl-2 pr-9 py-1.5 text-xs text-right font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#8B0A2B] disabled:bg-slate-50"
                      />
                      <span className="absolute right-2 text-[10px] font-semibold text-slate-400 pointer-events-none">
                        LKR
                      </span>
                    </div>
                  </td>
                  <td className="hidden min-[700px]:table-cell px-2.5 py-2 text-center">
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
