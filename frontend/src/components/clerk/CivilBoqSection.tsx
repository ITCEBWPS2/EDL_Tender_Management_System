import React, { useState } from 'react';
import { OpeningDateTimeValue } from './OpeningDateTimeValue';
import { formatBidSecurityText, resolveBidSecurityValue } from '../../utils/bidSecurity';
import { Plus, Trash2, ArrowUp, ArrowDown, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { buildSheetDescription } from '../../config/categoryOpeningSheetMap';
import { formatAmount } from '../../utils/amountFormat';
import { formatBidBondExpiryForPrint } from '../../utils/bidBondExpiry';
import { calcCivilBoqTotals } from '../../utils/civilBoqCalc';

export interface CivilBillItem {
  id: string;
  billNo: string;
  description: string;
  bold: boolean;
  spansLeft: boolean;
  rowType: 'bill' | 'subtotal' | 'summary';
  underlinePrefix?: string;
  tall?: boolean;
}

export const CIVIL_NUMBERED_DEFAULT_ITEMS: CivilBillItem[] = [
  { id: 'c1_b1', billNo: 'Bill No. 01', description: 'Preliminaries', bold: false, spansLeft: false, rowType: 'bill' },
  { id: 'c1_b2', billNo: 'Bill No. 02', description: 'Demolition', bold: false, spansLeft: false, rowType: 'bill' },
  { id: 'c1_b3', billNo: 'Bill No. 03', description: 'Construction of road', bold: false, spansLeft: false, rowType: 'bill' },
  { id: 'c1_st1', billNo: '', description: 'Sub Total 01', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c1_disc', billNo: '', description: 'Less : Discounts if any (................%)', bold: false, spansLeft: true, rowType: 'bill', underlinePrefix: 'Less :' },
  { id: 'c1_st2', billNo: '', description: 'Sub Total 02', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c1_prov', billNo: '', description: 'Add : Provisional sum', bold: false, spansLeft: true, rowType: 'bill' },
  { id: 'c1_st3', billNo: '', description: 'Sub Total 03', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c1_tot_ex', billNo: '', description: 'Total Bid Amount including NBT/Other excluding Value Added Tax ( VAT) carried to Form of Bid in Page No......', bold: true, spansLeft: true, rowType: 'summary', tall: true },
  { id: 'c1_vat', billNo: '', description: 'Add: Value Added Tax (VAT) ....%', bold: false, spansLeft: true, rowType: 'bill' },
  { id: 'c1_tot_in', billNo: '', description: 'Total Bid Amount Including Value Added Tax (VAT)', bold: false, spansLeft: true, rowType: 'summary' },
  { id: 'c1_words', billNo: '', description: 'Total Bid Amount (excluding VAT)  In Words ; Sri Lanka Rupees', bold: true, spansLeft: true, rowType: 'summary' }
];

export const CIVIL_NAMED_DEFAULT_ITEMS: CivilBillItem[] = [
  { id: 'c2_b1', billNo: '', description: 'Preliminaries', bold: true, spansLeft: false, rowType: 'bill' },
  { id: 'c2_b2', billNo: '', description: 'Demolition Work', bold: true, spansLeft: false, rowType: 'bill' },
  { id: 'c2_b3', billNo: '', description: 'Metal Work', bold: true, spansLeft: false, rowType: 'bill' },
  { id: 'c2_b4', billNo: '', description: 'Builders Work', bold: true, spansLeft: false, rowType: 'bill' },
  { id: 'c2_st1', billNo: '', description: 'Sub Total . 01', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c2_disc', billNo: '', description: 'Less: Discount if any', bold: true, spansLeft: true, rowType: 'bill' },
  { id: 'c2_st2', billNo: '', description: 'Sub Total ...................2', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c2_cont', billNo: '', description: 'Add 10% contingencies', bold: true, spansLeft: true, rowType: 'bill' },
  { id: 'c2_st3', billNo: '', description: 'Sub Total ...................3', bold: true, spansLeft: true, rowType: 'subtotal' },
  { id: 'c2_vat', billNo: '', description: 'Add VAT', bold: true, spansLeft: true, rowType: 'bill' },
  { id: 'c2_tot', billNo: '', description: 'Total Bid Amount with VAT', bold: true, spansLeft: true, rowType: 'summary' }
];

export function formatCivilYyyyMmDdDot(dateVal: string | null | undefined): string {
  if (!dateVal) return '';
  const m = String(dateVal).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}.${mo}.${day}`;
}

interface CivilControlsProps {
  sheetType: 'civil_boq_numbered' | 'civil_boq_named';
  biddersPerPage: number;
  onBiddersPerPageChange: (n: number) => void;
  firstBidderNo: number;
  onFirstBidderNoChange: (n: number) => void;
  remarksHeight: 'normal' | 'tall';
  onRemarksHeightChange: (h: 'normal' | 'tall') => void;
  showBidBond: boolean;
  onShowBidBondChange: (v: boolean) => void;
  showDuplicate: boolean;
  onShowDuplicateChange: (v: boolean) => void;
  showRemarks: boolean;
  onShowRemarksChange: (v: boolean) => void;
  formOfBidPageNo?: string;
  onFormOfBidPageNoChange?: (v: string) => void;
  vatPct?: number | string;
  onVatPctChange?: (v: string) => void;
  showDiscount?: boolean;
  onShowDiscountChange?: (v: boolean) => void;
  showProvisional?: boolean;
  onShowProvisionalChange?: (v: boolean) => void;
  showVat?: boolean;
  onShowVatChange?: (v: boolean) => void;
  billItems: CivilBillItem[];
  onBillItemsChange: (items: CivilBillItem[]) => void;
}

export function CivilBoqControls({
  sheetType,
  biddersPerPage,
  onBiddersPerPageChange,
  firstBidderNo,
  onFirstBidderNoChange,
  remarksHeight,
  onRemarksHeightChange,
  showBidBond,
  onShowBidBondChange,
  showDuplicate,
  onShowDuplicateChange,
  showRemarks,
  onShowRemarksChange,
  formOfBidPageNo = '',
  onFormOfBidPageNoChange,
  vatPct = 18,
  onVatPctChange,
  showDiscount = true,
  onShowDiscountChange,
  showProvisional = true,
  onShowProvisionalChange,
  showVat = true,
  onShowVatChange,
  billItems = [],
  onBillItemsChange
}: CivilControlsProps) {
  const [billSectionOpen, setBillSectionOpen] = useState(false);
  const isNumbered = sheetType === 'civil_boq_numbered';

  const handleResetDefaults = () => {
    const defaults = isNumbered ? CIVIL_NUMBERED_DEFAULT_ITEMS : CIVIL_NAMED_DEFAULT_ITEMS;
    onBillItemsChange(defaults.map(item => ({ ...item })));
  };

  const handleAddBillItem = () => {
    const nextIdx = billItems.filter(i => i.rowType === 'bill' && !i.spansLeft).length + 1;
    const newItem: CivilBillItem = {
      id: `cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      billNo: isNumbered ? `Bill No. ${String(nextIdx).padStart(2, '0')}` : '',
      description: `Bill Item ${nextIdx}`,
      bold: !isNumbered,
      spansLeft: false,
      rowType: 'bill'
    };
    onBillItemsChange([...billItems, newItem]);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= billItems.length) return;
    const copy = [...billItems];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onBillItemsChange(copy);
  };

  return (
    <div className="space-y-4">
      {/* Civil Page & Layout Settings */}
      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
        <div className="text-xs font-bold text-slate-800 uppercase tracking-wider">Civil BOQ Layout Options</div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bidder columns per page</label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onBiddersPerPageChange(Math.max(1, biddersPerPage - 1))}
                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold"
              >-</button>
              <span className="w-8 text-center text-xs font-bold text-slate-800">{biddersPerPage}</span>
              <button
                type="button"
                onClick={() => onBiddersPerPageChange(Math.min(8, biddersPerPage + 1))}
                className="w-7 h-7 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold"
              >+</button>
            </div>
          </div>

          {isNumbered && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">First bidder number</label>
              <input
                type="number"
                min={1}
                max={99}
                value={firstBidderNo}
                onChange={(e) => onFirstBidderNoChange(Math.max(1, parseInt(e.target.value || '1', 10) || 1))}
                className="w-20 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Remarks row height</label>
            <select
              value={remarksHeight}
              onChange={(e) => onRemarksHeightChange(e.target.value === 'tall' ? 'tall' : 'normal')}
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
            >
              <option value="normal">Normal</option>
              <option value="tall">Tall</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showBidBond} onChange={(e) => onShowBidBondChange(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>Bid Bond block</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showDuplicate} onChange={(e) => onShowDuplicateChange(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>Duplicate row</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showRemarks} onChange={(e) => onShowRemarksChange(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>Remarks row</span>
          </label>
        </div>
      </div>

      {/* Bid Summary Settings */}
      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <div className="text-xs font-bold text-slate-800">Bid Summary Settings</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Form of Bid Page No.</label>
            <input
              type="text"
              value={formOfBidPageNo}
              onChange={(e) => onFormOfBidPageNoChange?.(e.target.value)}
              placeholder="e.g. 12"
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">VAT %</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={vatPct}
              onChange={(e) => onVatPctChange?.(e.target.value)}
              placeholder="18"
              className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-700">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showDiscount} onChange={(e) => onShowDiscountChange?.(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>Discount rows</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showProvisional} onChange={(e) => onShowProvisionalChange?.(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>Provisional sum rows</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showVat} onChange={(e) => onShowVatChange?.(e.target.checked)} className="rounded text-[#8B0A2B]" />
            <span>VAT rows</span>
          </label>
        </div>
      </div>

      {/* Collapsible BILL ITEMS Editor */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setBillSectionOpen(o => !o)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-800 bg-slate-50/80 rounded-t-xl border-b border-slate-200"
        >
          <span>BILL ITEMS ({billItems.length})</span>
          {billSectionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {billSectionOpen && (
          <div className="p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleAddBillItem}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#8B0A2B] text-white hover:bg-[#6b0720]"
              >
                <Plus className="w-3 h-3" /> Add Bill Item
              </button>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="w-3 h-3" /> Reset to template default
              </button>
            </div>

            <div className="space-y-2">
              {billItems.map((item, idx) => (
                <div key={item.id} className="p-2 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    {!item.spansLeft && (
                      <input
                        type="text"
                        value={item.billNo}
                        onChange={(e) => {
                          const copy = [...billItems];
                          copy[idx] = { ...item, billNo: e.target.value };
                          onBillItemsChange(copy);
                        }}
                        placeholder="Bill No."
                        className="w-24 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                      />
                    )}
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => {
                        const copy = [...billItems];
                        copy[idx] = { ...item, description: e.target.value };
                        onBillItemsChange(copy);
                      }}
                      placeholder="Description"
                      className="flex-1 px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                    />
                    <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30">
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === billItems.length - 1} className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30">
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onBillItemsChange(billItems.filter((_, i) => i !== idx))}
                      className="p-1 text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.bold}
                        onChange={(e) => {
                          const copy = [...billItems];
                          copy[idx] = { ...item, bold: e.target.checked };
                          onBillItemsChange(copy);
                        }}
                      />
                      <span>Bold</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.spansLeft}
                        onChange={(e) => {
                          const copy = [...billItems];
                          copy[idx] = { ...item, spansLeft: e.target.checked };
                          onBillItemsChange(copy);
                        }}
                      />
                      <span>Spans both left columns</span>
                    </label>
                    <select
                      value={item.rowType}
                      onChange={(e) => {
                        const copy = [...billItems];
                        copy[idx] = { ...item, rowType: e.target.value as any };
                        onBillItemsChange(copy);
                      }}
                      className="px-1.5 py-0.5 border border-slate-300 rounded bg-white text-[11px]"
                    >
                      <option value="bill">Bill item</option>
                      <option value="subtotal">Sub total</option>
                      <option value="summary">Summary</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface CivilPreviewProps {
  formData: any;
  pageIdx: number;
}

export function CivilBoqPreviewPage({ formData, pageIdx }: CivilPreviewProps) {
  const isNumbered = formData.sheetType === 'civil_boq_numbered';
  const perPage = Math.max(1, Math.min(8, Number(formData.civilBiddersPerPage) || (isNumbered ? 6 : 4)));
  const firstBidderNo = Math.max(1, Number(formData.civilFirstBidderNo) || 1);
  const remarksTall = (formData.civilRemarksHeight || (isNumbered ? 'normal' : 'tall')) === 'tall';
  const showBidBond = formData.civilShowBidBond !== false;
  const showDuplicate = formData.civilShowDuplicate !== false;
  const showRemarks = formData.civilShowRemarks !== false;

  const rawBillItems: CivilBillItem[] = Array.isArray(formData.civilBillItems) && formData.civilBillItems.length > 0
    ? formData.civilBillItems
    : (isNumbered ? CIVIL_NUMBERED_DEFAULT_ITEMS : CIVIL_NAMED_DEFAULT_ITEMS);

  const showDiscount = formData.civilShowDiscount !== false;
  const showProvisional = formData.civilShowProvisional !== false;
  const showVat = formData.civilShowVat !== false;
  const vatPctVal = formData.civilVatPct !== undefined && formData.civilVatPct !== '' ? formData.civilVatPct : 18;
  const formPageNo = String(formData.civilFormOfBidPageNo || '').trim();

  const billItems: CivilBillItem[] = rawBillItems.filter((item) => {
    if (!showDiscount && (item.id === 'c1_disc' || item.id === 'c1_st2' || item.id === 'c2_disc' || item.id === 'c2_st2')) return false;
    if (!showProvisional && (item.id === 'c1_prov' || item.id === 'c1_st3' || item.id === 'c2_cont' || item.id === 'c2_st3')) return false;
    if (!showVat && (item.id === 'c1_vat' || item.id === 'c1_tot_in' || item.id === 'c2_vat' || item.id === 'c2_tot')) return false;
    return true;
  });

  const bidders = Array.isArray(formData.bidders) ? formData.bidders : [];
  const pageBidders = Array.from({ length: perPage }).map((_, i) => ({
    globalIdx: pageIdx * perPage + i,
    bidder: bidders[pageIdx * perPage + i] || null,
    totals: calcCivilBoqTotals(bidders[pageIdx * perPage + i], rawBillItems, { vatPct: vatPctVal })
  }));

  const tenderDesc = buildSheetDescription(formData.sheetDescription || formData.tenderDescription || '');
  const tenderNo = String(formData.tenderNumber || '').trim();
  const dateStr = formatCivilYyyyMmDdDot(formData.openingDate);
  const timeStr = formData.openingTime ?? '';

  const committee = Array.isArray(formData.committee) && formData.committee.length > 0
    ? formData.committee
    : [
        { name: 'Eng (Ms) G.C. Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs. K.A.D.S. Gayani', designation: 'AA (Exp.)' },
        { name: 'Mrs. T.A.T.E. Premathilaka', designation: 'Pro.Clerk 1' }
      ];

  return (
    <div className="flex flex-col justify-between h-full text-black" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
      <div className="flex-1 min-h-0">
        <div data-sheet-header className="shrink-0">
          <div data-sheet-desc data-base-pt="9.5" className="text-center font-bold text-[12px] leading-[1.15]">
            {tenderDesc}
          </div>
          <div className="text-center font-bold text-[11.5px] mt-0.5">
            Tender No : {tenderNo}
          </div>
          <div className="text-left font-bold text-[10.5px] mt-1 mb-1">
            <span>Tender Opening Date &amp; Time : </span>
            <OpeningDateTimeValue
              date={dateStr}
              time={timeStr}
              preserveRawDate
              separator={isNumbered ? undefined : ' at '}
              datePlaceholder=".........."
              timePlaceholder="10.00am"
              className="font-bold"
            />
          </div>
        </div>

        <table className="w-full border-collapse table-fixed text-[9.5px]" style={{ border: '1px solid #000' }}>
          <colgroup>
            <col style={{ width: '7.5%' }} />
            <col style={{ width: '25%' }} />
            {pageBidders.map((_, i) => (
              <col key={i} style={{ width: `${67.5 / perPage}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr style={{ height: '56px' }}>
              <th className="font-bold text-center align-middle px-1" style={{ border: '1px solid #000' }}>
                {isNumbered ? 'Bill No.' : 'Bill No'}
              </th>
              <th className="font-bold text-center align-middle px-1" style={{ border: '1px solid #000' }}>
                Description
              </th>
              {pageBidders.map(({ globalIdx, bidder }, i) => {
                const hdrLabel = isNumbered
                  ? `Bidder No. ${String(firstBidderNo + globalIdx).padStart(2, '0')}`
                  : "Bidder's Name & Address";
                const nameAddr = bidder
                  ? [bidder.name, bidder.address, bidder.nameAndAddress].filter(Boolean).join('\n').trim()
                  : '';
                return (
                  <th key={i} className="align-top p-1 font-normal" style={{ border: '1px solid #000' }}>
                    <div className={`font-bold ${isNumbered ? 'text-left' : 'text-center'}`}>{hdrLabel}</div>
                    {nameAddr && (
                      <div className="text-left text-[8.5px] whitespace-pre-wrap mt-0.5 leading-tight">{nameAddr}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {billItems.map((item) => {
              let displayDesc = String(item.description || '');
              if (item.id === 'c1_tot_ex' && formPageNo) {
                displayDesc = displayDesc.replace('Page No......', `Page No. ${formPageNo}`);
              } else if (item.id === 'c1_vat') {
                displayDesc = displayDesc.replace('....%', `${vatPctVal}%`);
              }
              return (
              <tr key={item.id} style={{ height: item.tall ? '28px' : '18px' }}>
                {item.spansLeft ? (
                  <td colSpan={2} className={`px-1 py-0.5 align-middle text-left ${item.bold ? 'font-bold' : 'font-normal'}`} style={{ border: '1px solid #000' }}>
                    {item.underlinePrefix && displayDesc.startsWith(item.underlinePrefix) ? (
                      <>
                        <span className="underline">{item.underlinePrefix}</span>
                        <span>{displayDesc.slice(item.underlinePrefix.length)}</span>
                      </>
                    ) : (
                      displayDesc
                    )}
                  </td>
                ) : (
                  <>
                    <td className="px-1 py-0.5 align-middle text-left" style={{ border: '1px solid #000' }}>{item.billNo}</td>
                    <td className={`px-1 py-0.5 align-middle text-left ${item.bold ? 'font-bold' : 'font-normal'}`} style={{ border: '1px solid #000' }}>{displayDesc}</td>
                  </>
                )}
                {pageBidders.map(({ bidder, totals }, i) => {
                  const explicit = bidder?.amounts?.[item.id] ?? bidder?.values?.[item.id];
                  let cellText = explicit !== undefined && explicit !== '' ? formatAmount(explicit) : '';
                  if (!cellText && totals.hasAnyAmount) {
                    if (item.id === 'c1_st1' || item.id === 'c2_st1') cellText = totals.subTotal01;
                    else if (item.id === 'c1_disc' || item.id === 'c2_disc') cellText = totals.discountAmount;
                    else if (item.id === 'c1_st2' || item.id === 'c2_st2') cellText = totals.subTotal02;
                    else if (item.id === 'c1_prov') cellText = totals.provisionalSum;
                    else if (item.id === 'c1_st3' || item.id === 'c2_st3') cellText = totals.subTotal03;
                    else if (item.id === 'c1_tot_ex') cellText = totals.totalInclNbtExclVat;
                    else if (item.id === 'c1_vat' || item.id === 'c2_vat') cellText = totals.vatAmount;
                    else if (item.id === 'c1_tot_in' || item.id === 'c2_tot') cellText = totals.totalInclVat;
                    else if (item.id === 'c1_words') cellText = totals.inWords;
                  }
                  return (
                    <td key={i} className="px-1 py-0.5 align-middle text-center" style={{ border: '1px solid #000' }}>
                      {cellText}
                    </td>
                  );
                })}
              </tr>
              );
            })}

            {showBidBond && (
              <>
                <tr style={{ height: '18px' }}>
                  <td rowSpan={3} className="px-1 py-0.5 align-top text-left" style={{ border: '1px solid #000' }}>Bid Bond</td>
                  <td className="px-1 py-0.5 align-bottom text-left" style={{ border: '1px solid #000' }}>Bank/PIV</td>
                  {pageBidders.map(({ bidder }, i) => (
                    <td key={i} className="px-1 py-0.5 align-middle text-center" style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                      {bidder
                        ? formatBidSecurityText(
                            resolveBidSecurityValue(
                              bidder.bidBondBank || bidder.values?.bidBondBank || bidder.bankPiv || '',
                              bidder.bidSecurity,
                              bidder.bondType || bidder.securityType
                            )
                          )
                        : ''}
                    </td>
                  ))}
                </tr>
                <tr style={{ height: '18px' }}>
                  <td className="px-1 py-0.5 align-bottom text-left" style={{ border: '1px solid #000' }}>Bond No.</td>
                  {pageBidders.map(({ bidder }, i) => (
                    <td key={i} className="px-1 py-0.5 align-middle text-center" style={{ border: '1px solid #000' }}>
                      {bidder?.bidBondNo || bidder?.values?.bidBondNo || ''}
                    </td>
                  ))}
                </tr>
                <tr style={{ height: '18px' }}>
                  <td className="px-1 py-0.5 align-bottom text-left" style={{ border: '1px solid #000' }}>Expire On</td>
                  {pageBidders.map(({ bidder }, i) => (
                    <td key={i} className="px-1 py-0.5 align-middle text-center" style={{ border: '1px solid #000' }}>
                      {formatBidBondExpiryForPrint(bidder?.bidBondExpiry || bidder?.values?.bidBondExpiry || '', formData.sheetType)}
                    </td>
                  ))}
                </tr>
              </>
            )}

            {showDuplicate && (
              <tr style={{ height: '18px' }}>
                <td colSpan={2} className="px-1 py-0.5 align-bottom text-left" style={{ border: '1px solid #000' }}>Duplicate</td>
                {pageBidders.map(({ bidder }, i) => (
                  <td key={i} className="px-1 py-0.5 align-middle text-center" style={{ border: '1px solid #000' }}>
                    {bidder?.duplicate || bidder?.values?.duplicate || ''}
                  </td>
                ))}
              </tr>
            )}

            {showRemarks && (
              <tr style={{ height: remarksTall ? '38px' : '18px' }}>
                <td colSpan={2} className="px-1 py-0.5 align-bottom text-left" style={{ border: '1px solid #000' }}>Remarks</td>
                {pageBidders.map(({ bidder }, i) => (
                  <td key={i} className="px-1 py-0.5 align-top text-center" style={{ border: '1px solid #000' }}>
                    {bidder?.remarks || bidder?.values?.remarks || ''}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* BOC Committee */}
      <div data-sheet-footer className="shrink-0 mt-2 text-[10px]">
        <div className="font-bold mb-1">BOC Committee</div>
        <table className="border-collapse text-[9.5px]" style={{ width: '58%' }}>
          <thead>
            <tr>
              <th className="text-left font-bold pb-0.5 w-[35%]">Name</th>
              <th className="text-left font-bold pb-0.5 w-[28%]">Designation</th>
              <th className="text-left font-bold pb-0.5 w-[37%]">Signature</th>
            </tr>
          </thead>
          <tbody>
            {committee.map((m: any, idx: number) => (
              <tr key={idx}>
                <td className="py-0.5 pr-2">{m.name}</td>
                <td className="py-0.5 pr-2">{m.designation}</td>
                <td className="py-0.5">........................................</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
