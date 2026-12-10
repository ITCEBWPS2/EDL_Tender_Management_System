import React, { useLayoutEffect, useRef, useState } from 'react';
import { SecuritySheetConfig } from '../../config/securitySheetConfig';
import { SHEET_LAYOUT, computeBidderBlockHeightMm } from '../../config/sheetLayout';
import { useFieldHighlight } from '../../context/FieldHighlightContext';

interface SecuritySheetPreviewProps {
  config: SecuritySheetConfig;
  tenderNumber: string;
  description: string;
  openingTime: string;
  openingDate: string;
  bidSecurityAmount?: string;
  bidders: any[];
}

function formatBidSecurity(raw: string | undefined, fallback: string): string {
  const src = (raw && raw.trim()) ? raw.trim() : fallback;
  const cleaned = src.replace(/rs\.?/gi, '').replace(/\/-/g, '').replace(/,/g, '').trim();
  const num = Number(cleaned);
  if (!Number.isNaN(num) && cleaned !== '') {
    return `RS.${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return src.toUpperCase().startsWith('RS.') ? src : `RS.${src}`;
}

export const SecuritySheetPreview: React.FC<SecuritySheetPreviewProps> = ({
  config,
  tenderNumber,
  description,
  openingTime,
  openingDate,
  bidSecurityAmount,
  bidders
}) => {
  const visibleCols = config.columns.filter((c) => !c.hidden);
  const totalWidthPct = visibleCols.reduce((sum, c) => sum + (Number(c.widthPct) || 5), 0) || 100;
  const colWidthStyle = (w: number) => `${((Number(w) || 5) / totalWidthPct) * 100}%`;
  const blockCount = SHEET_LAYOUT.BIDDER_ROW_COUNT;
  const blockHeightMm = computeBidderBlockHeightMm(blockCount);
  const { activeField, flashField } = useFieldHighlight();

  const contentRef = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(1);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => {
      const sw = el.scrollWidth || 1047;
      const sh = el.scrollHeight || 733;
      const next = Math.min(1047 / sw, 733 / sh, 1);
      setFitScale(Math.max(0.65, Number(next.toFixed(3))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [visibleCols.length, blockCount, config.rowTemplates.length, config.officials.length]);

  const hlClass = (key: string) =>
    activeField === key
      ? 'outline outline-2 outline-amber-500 bg-amber-50/70 transition-all'
      : flashField === key
      ? 'bg-amber-100/80 transition-colors'
      : '';

  // Build 2-row header structure
  const groupName = 'VALUE OF THE BID SECURITY';
  const groupCols = visibleCols.filter((c) => c.group === groupName);

const SHEET_FONT_SIZE = `${SHEET_LAYOUT.TABLE_PT}pt`;

    return (
    <div
      ref={contentRef}
      className="bg-white text-black mx-auto flex flex-col"
      style={{
        ['--bidder-block-height' as any]: `${blockHeightMm}mm`,
        fontFamily: SHEET_LAYOUT.FONT_FAMILY,
        width: fitScale < 1 ? `${(100 / fitScale).toFixed(2)}%` : '100%',
        fontSize: SHEET_FONT_SIZE,
        lineHeight: 1.05,
        wordBreak: 'normal',
        overflowWrap: 'normal',
        hyphens: 'none',
        transform: `scale(${fitScale})`,
        transformOrigin: 'top left'
      }}
    >
      {/* Centered Title */}
      <div className="text-center font-bold mb-1" style={{ fontSize: `${SHEET_LAYOUT.TITLE_PT}pt` }}>
        {config.title}
      </div>

      {/* Header Metadata */}
      <div className="space-y-0.5 mb-[3mm]" style={{ fontSize: `${SHEET_LAYOUT.DETAIL_PT}pt` }}>
        <div className={`flex ${hlClass('tenderNumber')}`} data-field="tenderNumber">
          <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.tenderNumberLabel}</span>
          <span className="font-bold">: {tenderNumber}</span>
        </div>
        <div className={`flex ${hlClass('description')}`} data-field="description">
          <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.descriptionLabel}</span>
          <span className="font-bold">: {description}</span>
        </div>
        <div className={`flex ${hlClass('openingDateTime')}`} data-field="openingDateTime">
          <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.openingDateTimeLabel}</span>
          <span className="font-bold">
            : {openingTime} &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; {openingDate}
          </span>
        </div>
      </div>

      {/* Main Table */}
      <div>
      <table
        className="w-full border-collapse border border-black break-inside-avoid"
        style={{ fontSize: SHEET_FONT_SIZE, tableLayout: 'fixed', pageBreakInside: 'avoid' }}
      >
        <colgroup>
          {visibleCols.map((col) => (
            <col key={col.id} style={{ width: colWidthStyle(col.widthPct) }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {(() => {
              const cells: React.ReactNode[] = [];
              let renderedGroup = false;
              visibleCols.forEach((col) => {
                if (col.group === groupName) {
                  if (!renderedGroup) {
                    renderedGroup = true;
                    cells.push(
                      <th
                        key="group-bid-security"
                        colSpan={groupCols.length}
                        data-field="bidSecurity"
                        className={`border border-black px-1 py-0.5 text-center font-bold align-middle ${hlClass('bidSecurity')}`}
                      >
                        {groupName} {formatBidSecurity(config.labels.bidSecurityAmount, bidSecurityAmount || '60,000.00')}
                      </th>
                    );
                  }
                } else {
                  cells.push(
                    <th
                      key={col.id}
                      rowSpan={2}
                      style={{ width: colWidthStyle(col.widthPct) }}
                      className="border border-black px-1 py-1 text-center font-bold align-middle leading-tight"
                    >
                      {col.header}
                    </th>
                  );
                }
              });
              return cells;
            })()}
          </tr>
          <tr>
            {groupCols.map((col) => (
              <th
                key={col.id}
                style={{ width: colWidthStyle(col.widthPct) }}
                className="border border-black px-1 py-0.5 text-center font-bold align-middle leading-tight"
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: blockCount }).map((_, bIdx) => {
            const bidder = bidders[bIdx] || {};
            const rowCount = config.rowTemplates.length;

            return config.rowTemplates.map((rt, rIdx) => {
              const isFirstRow = rIdx === 0;
              const isLastRow = rIdx === rowCount - 1;
              const descText = rt.description
                .replace(/\{days\}/gi, String(config.labels.daysCount || 366))
                .replace(/366/g, String(config.labels.daysCount || 366));

              const cells: React.ReactNode[] = [];
              let i = 0;
              while (i < visibleCols.length) {
                const col = visibleCols[i];
                if (col.mergeAcrossBlock) {
                  if (isFirstRow) {
                    let val = '';
                    if (col.id === 'offer_no') val = String(bIdx + 1);
                    else if (col.id === 'name_address') val = bidder.bidderNameAddress || bidder.nameAddressText || bidder.name || bidder.companyName || '';
                    else if (col.id === 'duplicate_received') val = bidder.duplicateReceived || '';
                    else if (col.id === 'bank_piv') {
                      const rawType = String(bidder.securityType || bidder.bankPiv || bidder.bank || '').trim();
                      const low = rawType.toLowerCase();
                      const bankName = String(bidder.securityBank || '').trim();
                      if (low === 'piv') val = 'PIV';
                      else if (low === 'bank') val = bankName ? `Bank - ${bankName}` : 'Bank';
                      else if (low === 'cheque') val = bankName ? `Cheque - ${bankName}` : 'Cheque';
                      else val = rawType;
                    }
                    else if (col.id === 'bond_no') val = bidder.bondNo || bidder.bidBondNo || '';
                    else if (col.id === 'bond_expiry') {
                      const rawDate = String(bidder.bidBondExpiredOn || bidder.bondExpiry || bidder.bidBondExpiry || '').trim();
                      const m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
                      val = m ? `${m[3]}.${m[2]}.${m[1]}` : rawDate;
                    }
                    else if (col.id === 'remarks') val = bidder.remarks || '';
                    else val = bidder.values?.[col.id] || bidder[col.id] || '';

                    cells.push(
                      <td
                        key={col.id}
                        rowSpan={rowCount}
                        className="border border-black px-1 py-1 align-top"
                        style={{ textAlign: col.align }}
                      >
                        {val}
                      </td>
                    );
                  }
                  i += 1;
                } else if (col.id === 'description') {
                  cells.push(
                    <td
                      key={col.id}
                      className={`border border-black px-1 py-1 text-left align-middle leading-tight ${
                        isLastRow ? 'border-b-2 border-b-black' : ''
                      }`}
                    >
                      {descText}
                    </td>
                  );
                  i += 1;
                } else if (rt.layout === 'merged' && col.id === (rt.mergeFromColId || 'price_with_comm')) {
                  const endIdx = visibleCols.findIndex((c) => c.id === (rt.mergeToColId || 'vat_component'));
                  const span = endIdx >= i ? endIdx - i + 1 : 1;
                  cells.push(
                    <td
                      key={`${col.id}-merged`}
                      colSpan={span}
                      className={`border border-black px-1 py-1 text-center align-middle ${
                        isLastRow ? 'border-b-2 border-b-black' : ''
                      }`}
                    >
                      {bidder[`row_${rIdx}_total`] || ''}
                    </td>
                  );
                  i += span;
                } else {
                  cells.push(
                    <td
                      key={col.id}
                      className={`border border-black px-1 py-1 align-middle ${
                        isLastRow ? 'border-b-2 border-b-black' : ''
                      }`}
                      style={{ textAlign: col.align }}
                    >
                      {(() => {
                        const formatNum = (v: unknown) => {
                          if (v === null || v === undefined || v === '') return '';
                          const cleaned = String(v).replace(/,/g, '').trim();
                          const n = Number(cleaned);
                          if (!Number.isNaN(n) && cleaned !== '') {
                            return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                          }
                          return String(v);
                        };
                        const rowSpecific = bidder[`row_${rIdx}_${col.id}`] ?? bidder.values?.[col.id];
                        if (rowSpecific !== undefined && rowSpecific !== '') return formatNum(rowSpecific);
                        if (rIdx === 0) {
                          const keyMap: Record<string, string[]> = {
                            price_with_comm: ['ratesShiftWithoutFirearms', 'priceWithCommission', 'pricePer12HrWithComm', 'priceB'],
                            price_c: ['priceC', 'pricePer12HrC'],
                            epf_paid_to_emp: ['epfEmployeeD', 'epfPaidToEmp', 'epfD'],
                            etf_paid_to_emp: ['etfEmployeeE', 'etfPaidToEmp', 'etfE'],
                            epf_paid_from_emp: ['epfShiftF', 'epfPaidFromEmp', 'epfF'],
                            price_incl_epf: ['priceInclEpfCF', 'priceInclEpf', 'priceCF'],
                            commission_12hr: ['commission12Hr', 'commission'],
                            total_excl_vat: ['totalCostExclVat', 'totalExclVat'],
                            vat_component: ['vatComponent', 'vat']
                          };
                          const keys = keyMap[col.id] || [col.id];
                          for (const k of keys) {
                            if (bidder[k] !== undefined && bidder[k] !== '') return formatNum(bidder[k]);
                          }
                        }
                        return '';
                      })()}
                    </td>
                  );
                  i += 1;
                }
              }

              return (
                <tr
                  key={`b${bIdx}-r${rIdx}`}
                  style={{ height: `calc(var(--bidder-block-height) / ${rowCount})` }}
                >
                  {cells}
                </tr>
              );
            });
          })}
        </tbody>
      </table>
      </div>

      {/* Footer: BOC Officials (Left) + Receipt Block (Right) */}
      <div className="mt-[8mm] flex justify-between items-start break-inside-avoid" style={{ fontSize: '8pt', pageBreakInside: 'avoid' }}>
        <div className={`w-[55%] ${hlClass('bocOfficials')}`} data-field="bocOfficials">
          <div className="font-bold underline mb-0.5">BOC OFFICIALS</div>
          <table className="w-full" style={{ fontSize: SHEET_FONT_SIZE }}>
            <thead>
              <tr>
                <th className="w-6"></th>
                <th className="officials-name-col text-left font-bold pb-1">NAME</th>
                <th className="text-center font-bold pb-1">DESIGNATION</th>
                <th className="text-center font-bold pb-1">SIGNATURE</th>
              </tr>
            </thead>
            <tbody>
              {config.officials.map((off, idx) => (
                <tr key={idx}>
                  <td className="py-0.5 font-bold">{idx + 1}</td>
                  <td className="officials-name-col py-0.5 font-bold">{off.name}</td>
                  <td className="py-0.5 font-bold text-center">{off.designation}</td>
                  <td className="py-0.5 text-center">……………………..</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {config.showReceiptBlock && (
          <div className="w-[38%] font-bold space-y-0.5 pt-2" style={{ fontSize: SHEET_FONT_SIZE }}>
            <div>Received……………Originals &amp;……………. Duplicates of the above Tender.</div>
            <div>Name &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:………………………………………</div>
            <div>Designation :………………………………………</div>
            <div>Signature &nbsp;&nbsp;&nbsp;&nbsp;:…………………………………………</div>
          </div>
        )}
      </div>
    </div>
  );
};
