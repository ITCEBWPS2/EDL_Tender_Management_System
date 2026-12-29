/**
 * Dedicated Live Preview / Print component for "Material 2" (sheetType: "material_2").
 * Currently a full standalone copy of the Material 1 (13-column) layout.
 * Customize this file once the official Material 2 opening sheet layout is finalized.
 */

import React from 'react';
import { OpeningDateTimeValue } from './OpeningDateTimeValue';
import { SHEET_FOOTER_LABEL } from '../../config/categoryOpeningSheetMap';
import { formatAmount } from '../../utils/amountFormat';
import { formatBidBondExpiryForPrint } from '../../utils/bidBondExpiry';

export interface Material2OpeningSheetPreviewProps {
  formData: {
    companyHeading?: string;
    tenderNumber?: string;
    sheetDescription?: string;
    defaultSheetDescription?: string;
    tenderDescription?: string;
    openingDateFormatted?: string;
    openingDate?: string | null;
    openingTime?: string;
    bidSecurityAmount?: string;
    footerText?: string;
    bidders?: any[];
    items?: Array<{ description?: string; qty?: string; unit?: string }>;
    committee?: Array<{ name: string; designation: string }>;
  };
  pageIdx: number;
  total: number;
  formatDotDate: (dateVal: any) => string;
  getBidderFieldValue: (bidder: any, key: string, colIdx?: number) => string;
  renderRowHoverActions: (rowIndex: number) => React.ReactNode;
}

export const Material2OpeningSheetPreview: React.FC<Material2OpeningSheetPreviewProps> = ({
  formData,
  pageIdx,
  total,
  formatDotDate,
  getBidderFieldValue,
  renderRowHoverActions
}) => {
  const isFirstPage = pageIdx === 0;
  const isLastPage = pageIdx === total - 1;
  const perPage = 3;
  const pageBidders = (formData.bidders || []).slice(pageIdx * perPage, (pageIdx + 1) * perPage);
  const displayCount = pageBidders.length;
  const itemsList =
    formData.items && formData.items.length > 0
      ? formData.items
      : [{ description: 'Material 2 Supply Item', qty: '10', unit: 'Nos' }];
  const itemsPerBlock = itemsList.length;

  return (
    <div className="flex flex-col justify-between flex-1 h-full">
      <div className="flex-1 min-h-0">
        {isFirstPage ? (
          <div data-sheet-header className="shrink-0">
            <div className="text-center font-bold text-[17px] mb-2 text-slate-900">
              {formData.companyHeading && formData.companyHeading.trim()
                ? formData.companyHeading.trim()
                : 'Electricity Distribution Lanka (Private) Limited'}
            </div>
            <div className="mb-2 space-y-1 text-[13px] leading-[1.15]">
              <div className="flex items-start">
                <span className="w-60 shrink-0 font-normal">TENDER NUMBER</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <span
                  className="font-bold flex-1"
                  style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                >
                  {formData.tenderNumber || '[Tender No]'}
                </span>
              </div>
              <div className="flex items-start">
                <span className="w-60 shrink-0 font-normal">DISCRIPTION OF THE TENDER</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <span
                  data-sheet-desc
                  data-base-pt="10"
                  className="font-bold flex-1 leading-[1.15]"
                  style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                >
                  {formData.sheetDescription !== undefined && formData.sheetDescription !== null
                    ? formData.sheetDescription
                    : formData.defaultSheetDescription ||
                      formData.tenderDescription ||
                      'Opening Schedule for Material 2 Supply'}
                </span>
              </div>
              <div className="flex items-start">
                <span className="w-60 shrink-0 font-normal">DATE &amp; TIME OF THE OPENING</span>
                <span className="w-6 shrink-0 text-center font-normal">:</span>
                <OpeningDateTimeValue
                  date={formData.openingDateFormatted || formatDotDate(formData.openingDate)}
                  time={formData.openingTime}
                  timePlaceholder="10.00A.M."
                  className="font-bold flex-1"
                />
              </div>
            </div>
          </div>
        ) : (
          <div
            data-sheet-header
            className="mb-3 pb-2 border-b border-black text-[12px] flex items-center justify-between shrink-0"
          >
            <div>
              <span className="font-bold">TENDER NUMBER: </span>
              <span>{formData.tenderNumber}</span>
              <span className="mx-2">|</span>
              <span className="font-bold">DISCRIPTION: </span>
              <span className="italic">{formData.sheetDescription || formData.tenderDescription}</span>
            </div>
            <span className="font-bold italic">
              Page {pageIdx + 1} of {total} (Continuation)
            </span>
          </div>
        )}

        <div className="mb-2">
          <table
            className="w-full text-[9px] leading-tight"
            style={{ tableLayout: 'fixed', width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}
          >
            <thead>
              <tr style={{ height: '22px' }}>
                <th rowSpan={2} style={{ width: '4.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  OFFER<br />NO
                </th>
                <th rowSpan={2} style={{ width: '16.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  NAME &amp; ADDRESS OF<br />THE BIDDER
                </th>
                <th rowSpan={2} style={{ width: '13.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  Item Description
                </th>
                <th rowSpan={2} style={{ width: '5.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  Qty
                </th>
                <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  UNIT PRICE<br />WITHOUT<br />VAT Rs.
                </th>
                <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  TOTAL PRICE<br />WITHOUT<br />VAT Rs.
                </th>
                <th rowSpan={2} style={{ width: '6.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  TOTAL VAT<br />Rs.
                </th>
                <th rowSpan={2} style={{ width: '7.0%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  TOTAL PRICE<br />WITH VAT<br />Rs.
                </th>
                <th colSpan={4} style={{ width: '25.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold bg-slate-50/50">
                  VALUE OF THE BID SECURITY {formatAmount(formData.bidSecurityAmount || '20,000/-')}
                </th>
                <th rowSpan={2} style={{ width: '7.5%', border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  REMAKS
                </th>
              </tr>
              <tr style={{ height: '22px' }}>
                <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  BANK /<br />PIV
                </th>
                <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  Branch
                </th>
                <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  BOND<br />NO:
                </th>
                <th style={{ border: '1px solid #000' }} className="p-0.5 text-center font-bold">
                  BID BOND<br />EXPIERED ON
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: displayCount }).map((_, bIdx) => {
                const bidder = pageBidders[bIdx];
                const serialNum = pageIdx * perPage + bIdx + 1;
                const globalRowIdx = pageIdx * perPage + bIdx;
                return (
                  <React.Fragment key={bIdx}>
                    {itemsList.map((it, iIdx) => (
                      <tr
                        key={iIdx}
                        style={{
                          height:
                            itemsPerBlock === 1
                              ? 'var(--sheet-row-h, 64px)'
                              : `calc(var(--sheet-row-h, 64px) / ${itemsPerBlock})`
                        }}
                        className="group"
                      >
                        {iIdx === 0 && (
                          <td
                            rowSpan={itemsPerBlock}
                            className="sheet-cell-data p-1 align-middle text-center font-normal relative"
                            style={{ border: '1px solid #000' }}
                          >
                            {renderRowHoverActions(globalRowIdx)}
                            {bidder ? serialNum : ''}
                          </td>
                        )}
                        {iIdx === 0 && (
                          <td
                            rowSpan={itemsPerBlock}
                            className="sheet-cell-data p-2 align-middle text-center font-normal whitespace-pre-line"
                            style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                          >
                            {bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || ''}
                          </td>
                        )}
                        <td
                          className="sheet-cell-data p-2 align-middle text-center font-normal"
                          style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                        >
                          {it.description || (bidder ? getBidderFieldValue(bidder, 'itemDescription') : '')}
                        </td>
                        <td className="sheet-cell-data p-1 align-middle text-center font-normal" style={{ border: '1px solid #000' }}>
                          {it.qty
                            ? `${it.qty} ${it.unit || 'Nos'}`.trim()
                            : bidder
                            ? getBidderFieldValue(bidder, 'qty')
                            : ''}
                        </td>
                        <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">
                          {bidder ? formatAmount(getBidderFieldValue(bidder, 'unitPriceWithoutVat')) : ''}
                        </td>
                        <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">
                          {bidder ? formatAmount(getBidderFieldValue(bidder, 'totalPriceWithoutVat')) : ''}
                        </td>
                        <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">
                          {bidder ? formatAmount(getBidderFieldValue(bidder, 'totalVat')) : ''}
                        </td>
                        <td style={{ border: '1px solid #000' }} className="sheet-cell-data p-0.5 text-center align-middle font-normal text-[8.5px]">
                          {bidder ? formatAmount(getBidderFieldValue(bidder, 'totalPriceWithVat')) : ''}
                        </td>
                        {iIdx === 0 && (
                          <>
                            <td
                              rowSpan={itemsPerBlock}
                              style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                              className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                            >
                              {bidder ? getBidderFieldValue(bidder, 'bankPiv') : ''}
                            </td>
                            <td
                              rowSpan={itemsPerBlock}
                              style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                              className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                            >
                              {bidder ? getBidderFieldValue(bidder, 'branch') : ''}
                            </td>
                            <td
                              rowSpan={itemsPerBlock}
                              style={{ border: '1px solid #000' }}
                              className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                            >
                              {bidder ? getBidderFieldValue(bidder, 'bondNo') : ''}
                            </td>
                            <td
                              rowSpan={itemsPerBlock}
                              style={{ border: '1px solid #000' }}
                              className="sheet-cell-data p-0.5 text-center align-middle font-normal"
                            >
                              {bidder
                                ? formatBidBondExpiryForPrint(
                                    getBidderFieldValue(bidder, 'bidBondExpieredOn'),
                                    'material_2'
                                  )
                                : ''}
                            </td>
                            <td
                              rowSpan={itemsPerBlock}
                              style={{ border: '1px solid #000', overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                              className="sheet-cell-data p-1 text-center align-middle font-normal"
                            >
                              {bidder ? getBidderFieldValue(bidder, 'remarks') : ''}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isLastPage && (
        <div data-sheet-footer className="shrink-0">
          <div className="grid grid-cols-12 gap-6 pt-2">
            <div className="col-span-7 space-y-2">
              <div className="font-bold text-[13.5px]">
                <span className="underline underline-offset-4">BOC OFFICIALS</span>
              </div>
              <table className="w-full border-none border-collapse text-[12.5px]">
                <thead>
                  <tr>
                    <th className="w-6"></th>
                    <th className="officials-name-col text-left pb-1 font-bold">NAME</th>
                    <th className="text-left pb-1 font-bold">DESIGNATION</th>
                    <th className="text-left pb-1 font-bold">SIGNATURE</th>
                  </tr>
                </thead>
                <tbody>
                  {(formData.committee || []).map((member, idx) => (
                    <tr key={idx} style={{ height: '24px' }}>
                      <td className="align-middle font-bold">{idx + 1}</td>
                      <td className="officials-name-col align-middle font-bold pr-2">{member.name}</td>
                      <td className="align-middle font-bold pr-2">{member.designation}</td>
                      <td className="align-middle text-slate-700 font-normal">..........................</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="col-span-5 space-y-1.5 text-[12.5px] font-bold pl-4 border-l border-slate-100">
              <div>Received ................originals &amp; duplicates of the above tender.</div>
              <div className="pt-1">Name        :..............................</div>
              <div>Designation :..............................</div>
              <div>Signature   :..............................</div>
            </div>
          </div>

          <div className="text-right font-bold text-[13px] pt-2 text-slate-800">
            {formData.footerText || SHEET_FOOTER_LABEL}
          </div>
        </div>
      )}
    </div>
  );
};
