import React from 'react';
import { SecuritySheetConfig } from '../../config/securitySheetConfig';
import { SHEET_LAYOUT } from '../../config/sheetLayout';
import { useFieldHighlight } from '../../context/FieldHighlightContext';
import { OpeningDateTimeValue } from './OpeningDateTimeValue';
import { formatBidSecurityText, resolveBidSecurityValue } from '../../utils/bidSecurity';
import { formatMoneyFixed2, resolveSecurityMergedTotal } from '../../utils/amountFormat';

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
  const { activeField, flashField } = useFieldHighlight();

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
      className="bg-white text-black w-full flex flex-col flex-1 min-h-0"
      style={{
        fontFamily: SHEET_LAYOUT.FONT_FAMILY,
        fontSize: SHEET_FONT_SIZE,
        lineHeight: 1.05,
        wordBreak: 'normal',
        overflowWrap: 'normal',
        hyphens: 'none'
      }}
    >
      <div data-sheet-header className="shrink-0">
        {/* Centered Title */}
        <div className="text-center font-bold mb-1" style={{ fontSize: `${SHEET_LAYOUT.TITLE_PT}pt` }}>
          {config.title}
        </div>

        {/* Header Metadata */}
        <div className="space-y-0.5 mb-2" style={{ fontSize: '10pt', lineHeight: 1.15 }}>
          <div className={`flex ${hlClass('tenderNumber')}`} data-field="tenderNumber">
            <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.tenderNumberLabel.replace(/\s*:\s*$/, '')}</span>
            <span className="font-bold">: {tenderNumber}</span>
          </div>
          <div className={`flex items-start ${hlClass('description')}`} data-field="description">
            <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.descriptionLabel.replace(/\s*:\s*$/, '')}</span>
            <span className="font-bold mr-1">:</span>
            <span
              data-sheet-desc
              data-base-pt="10"
              className="font-bold flex-1"
              style={{ lineHeight: 1.15, overflowWrap: 'anywhere', wordBreak: 'break-word' }}
            >
              {description}
            </span>
          </div>
          <div className={`flex items-baseline ${hlClass('openingDateTime')}`} data-field="openingDateTime">
            <span className="w-[62mm] flex-shrink-0 whitespace-nowrap">{config.labels.openingDateTimeLabel.replace(/\s*:\s*$/, '')}</span>
            <span className="font-bold mr-1">:</span>
            <OpeningDateTimeValue
              date={openingDate}
              time={openingTime}
              timePlaceholder="10.00 A.M."
              className="font-bold"
            />
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="flex-1 min-h-0">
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
                      const rawType = bidder.bondType || bidder.securityType || bidder.bidSecurity?.type || '';
                      const rawBank = bidder.securityBank || bidder.bidSecurity?.bank || bidder.bankPiv || bidder.bank || '';
                      const resolvedBs = resolveBidSecurityValue(rawBank, bidder.bidSecurity, rawType);
                      val = formatBidSecurityText(resolvedBs);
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
                        style={{
                          textAlign: col.align,
                          overflowWrap: 'anywhere',
                          wordBreak: 'break-word'
                        }}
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
                  const fieldKey =
                    rIdx === 1
                      ? `bidder-${bIdx}-totalRowB`
                      : rIdx === 3
                        ? `bidder-${bIdx}-totalRowD`
                        : `bidder-${bIdx}-row_${rIdx}_total`;
                  const rawMerged = resolveSecurityMergedTotal(bidder, rIdx);
                  const formattedTotal = formatMoneyFixed2(rawMerged);
                  const mergedFontSize =
                    formattedTotal.length > 22
                      ? '7pt'
                      : formattedTotal.length > 16
                        ? '7.5pt'
                        : undefined;
                  cells.push(
                    <td
                      key={`${col.id}-merged`}
                      colSpan={span}
                      data-field={fieldKey}
                      className={`border border-black px-1.5 py-1 text-right align-middle whitespace-nowrap ${hlClass(fieldKey)} ${
                        isLastRow ? 'border-b-2 border-b-black' : ''
                      }`}
                      style={mergedFontSize ? { fontSize: mergedFontSize } : undefined}
                    >
                      {formattedTotal}
                    </td>
                  );
                  i += span;
                } else {
                  cells.push(
                    <td
                      key={col.id}
                      className={`border border-black px-1.5 py-1 align-middle whitespace-nowrap ${
                        isLastRow ? 'border-b-2 border-b-black' : ''
                      }`}
                      style={{ textAlign: col.align }}
                    >
                      {(() => {
                        const rowSpecific = bidder[`row_${rIdx}_${col.id}`] ?? bidder.values?.[col.id];
                        if (rowSpecific !== undefined && rowSpecific !== null && String(rowSpecific).trim() !== '') {
                          return formatMoneyFixed2(rowSpecific);
                        }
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
                            if (bidder[k] !== undefined && bidder[k] !== null && String(bidder[k]).trim() !== '') {
                              return formatMoneyFixed2(bidder[k]);
                            }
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
                  style={{ height: `calc(var(--bidder-block-height, 36mm) / ${rowCount})` }}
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
      <div data-sheet-footer className="shrink-0 mt-2 flex justify-between items-start break-inside-avoid" style={{ fontSize: '8pt', pageBreakInside: 'avoid' }}>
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
