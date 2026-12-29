import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { OpeningSheetEditor } from '../components/clerk/OpeningSheetEditor';
import * as apiModule from '../utils/api';
import {
  SHEET_LAYOUT,
  MM_TO_PX,
  computeMeasuredRowHeightPx,
  getTemplateRowBounds
} from '../config/sheetLayout';
import {
  buildItemRows,
  computeItItemFinancials,
  createEmptyItItem,
  migrateLegacyItBidder,
  syncFirstItItemToFlatFields,
  validateItBidderItems,
  IT_MAX_ITEMS_PER_BIDDER
} from '../config/itEquipmentConfig';

describe('IT Equipment Multi-Item Data Model, Form & Live Preview (Steps 1 & 2)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('migrates legacy flat bidder fields into items[0] with UUID and remarks', () => {
    const legacyBidder = {
      id: 'b_1',
      nameAndAddress: 'Tech Solutions (Pvt) Ltd\nNo. 10, Colombo 03',
      makeModel: 'Dell OptiPlex 7010',
      unitPriceWithoutVat: '250000',
      totalPriceWithoutVat: '1000000',
      totalVat: '180000',
      totalPriceWithVat: '1180000',
      remarks: '1 year warranty'
    };

    const migrated = migrateLegacyItBidder(legacyBidder, {
      description: 'Desktop Computer',
      qty: '4',
      unit: 'Nos'
    });

    expect(migrated.items).toHaveLength(1);
    expect(migrated.items[0].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(migrated.items[0].description).toBe('Desktop Computer');
    expect(migrated.items[0].qty).toBe('4');
    expect(migrated.items[0].unit).toBe('Nos');
    expect(migrated.items[0].makeModel).toBe('Dell OptiPlex 7010');
    expect(migrated.items[0].unitPrice).toBe('250000');
    expect(migrated.items[0].totalExcl).toBe('1000000');
    expect(migrated.items[0].totalVat).toBe('180000');
    expect(migrated.items[0].totalIncl).toBe('1180000');
    expect(migrated.items[0].remarks).toBe('1 year warranty');
  });

  it('prefills one item per bidder from ITEM & QUANTITY defaults when bidder has no data', () => {
    const emptyBidder = {
      id: 'b_2',
      name: '',
      address: '',
      nameAndAddress: '',
      values: {}
    };

    const migrated = migrateLegacyItBidder(emptyBidder, {
      description: 'Laptop Computer',
      qty: '3',
      unit: 'Units'
    });

    expect(migrated.items).toHaveLength(1);
    expect(migrated.items[0].description).toBe('Laptop Computer');
    expect(migrated.items[0].qty).toBe('3');
    expect(migrated.items[0].unit).toBe('Units');
    expect(migrated.items[0].unitPrice).toBe('');
  });

  it('keeps Total Excl and Total Incl independent (no auto calculation from Qty/UnitPrice/VAT) and formats cleanly', () => {
    const fin = computeItItemFinancials({
      description: 'Printer',
      qty: '2',
      unit: 'Nos',
      unitPrice: '45000',
      totalVat: '16200',
      totalExcl: '',
      totalIncl: ''
    });
    expect(fin.unitPrice).toBe('45,000.00');
    expect(fin.totalVat).toBe('16,200.00');
    expect(fin.totalExcl).toBe('');
    expect(fin.totalIncl).toBe('');

    const manualFin = computeItItemFinancials({
      description: 'Printer',
      qty: '2',
      unit: 'Nos',
      unitPrice: '45000',
      totalVat: '16200',
      totalExcl: '88500',
      totalIncl: '104700'
    });
    expect(manualFin.totalExcl).toBe('88,500.00');
    expect(manualFin.totalIncl).toBe('104,700.00');

    const emptyFin = computeItItemFinancials(createEmptyItItem());
    expect(emptyFin.totalExcl).toBe('');
    expect(emptyFin.totalVat).toBe('');
    expect(emptyFin.totalIncl).toBe('');

    // Legacy override flags load without error and do not trigger recalculation
    const legacyWithOverrides = migrateLegacyItBidder({
      items: [
        {
          id: 'legacy-1',
          description: 'Switch',
          qty: '4',
          unit: 'Nos',
          unitPrice: '10000',
          totalExcl: '35000',
          totalVat: '5000',
          totalIncl: '41000',
          overrides: { totalExcl: true, totalIncl: false }
        } as any
      ]
    });
    expect((legacyWithOverrides.items[0] as any).overrides).toBeUndefined();
    expect(legacyWithOverrides.items[0].totalExcl).toBe('35000');
    expect(legacyWithOverrides.items[0].totalIncl).toBe('41000');
  });

  it('keeps flat bidder fields synced from items[0] for backward-compatible rendering', () => {
    const synced = syncFirstItItemToFlatFields({
      id: 'b_3',
      items: [
        {
          id: 'item-1',
          description: 'Router',
          qty: '5',
          unit: 'Nos',
          makeModel: 'Cisco ISR',
          unitPrice: '10000',
          totalExcl: '50,000.00',
          totalVat: '9000',
          totalIncl: '59,000.00'
        },
        {
          id: 'item-2',
          description: 'Switch',
          qty: '2',
          unit: 'Nos',
          makeModel: 'Cisco Catalyst',
          unitPrice: '20000',
          totalExcl: '40,000.00',
          totalVat: '7200',
          totalIncl: '47,200.00'
        }
      ]
    });

    expect(synced.makeModel).toBe('Cisco ISR');
    expect(synced.unitPriceWithoutVat).toBe('10,000.00');
    expect(synced.totalPriceWithoutVat).toBe('50,000.00');
    expect(synced.totalVat).toBe('9,000.00');
    expect(synced.totalPriceWithVat).toBe('59,000.00');
  });

  it('validates missing description and invalid/negative numbers inline', () => {
    const res = validateItBidderItems([
      {
        items: [
          {
            id: '1',
            description: '',
            qty: '-1',
            unit: 'Nos',
            makeModel: 'HP',
            unitPrice: 'abc',
            totalExcl: '-50',
            totalVat: '-10',
            totalIncl: 'bad'
          }
        ]
      }
    ]);

    expect(res.firstError).toContain('Bidder #1, Item #1');
    expect(res.errorsByKey['0-0-description']).toBeTruthy();
    expect(res.errorsByKey['0-0-qty']).toBeTruthy();
    expect(res.errorsByKey['0-0-unitPrice']).toBeTruthy();
    expect(res.errorsByKey['0-0-totalExcl']).toBeTruthy();
    expect(res.errorsByKey['0-0-totalVat']).toBeTruthy();
    expect(res.errorsByKey['0-0-totalIncl']).toBeTruthy();
  });

  it('computes row-height clamp (9-30mm) and exact max rows fitting at scale = 1', () => {
    const bounds = getTemplateRowBounds('it_related_items');
    expect(bounds.minMm).toBe(9);
    expect(bounds.maxMm).toBe(30);

    const printableHeightPx = SHEET_LAYOUT.PRINTABLE_H_MM * MM_TO_PX; // ~733.2px (194mm)
    const headerH = 80; // ~21mm
    const tableHeadH = 44; // ~11.6mm
    const footerH = 105; // ~27.8mm
    const gapPx = Math.round(4 * MM_TO_PX); // 15px

    const available = printableHeightPx - headerH - tableHeadH - footerH - gapPx;
    const minPx = bounds.minMm * MM_TO_PX; // ~34.0px
    const maxPx = bounds.maxMm * MM_TO_PX; // ~113.4px
    const maxRowsAtScale1 = Math.floor(available / minPx);
    expect(maxRowsAtScale1).toBe(14);

    // 5 rows (5 bidders x 1 item) stays near clamp max (~98px / 26mm)
    const h5 = computeMeasuredRowHeightPx({
      printableHeightPx,
      headerH,
      tableHeadH,
      footerH,
      gapPx,
      rowCount: 5,
      minPx,
      maxPx
    });
    expect(h5).toBeGreaterThan(80);

    // 15 rows (5 bidders x 3 items) clamps to minPx (~34.0px / 9mm) before uniform scaling
    const h15 = computeMeasuredRowHeightPx({
      printableHeightPx,
      headerH,
      tableHeadH,
      footerH,
      gapPx,
      rowCount: 15,
      minPx,
      maxPx
    });
    expect(h15).toBeCloseTo(minPx, 1);
  });

  it('renders merged multi-item blocks (3 + 1 + 2), data-field markers, block borders, and Table Designer mergeRows in live preview', async () => {
    sessionStorage.setItem('user', JSON.stringify({ role: 'Clerk 1', email: 'clerk1@ceb-tms.local' }));

    const mockSheet = {
      tenderId: 'tender-it-2',
      tenderNumber: 'WPSII/Q/2026/47',
      tenderDescription: 'Procurement of IT Equipment',
      sheetDescription: 'Procurement of IT Equipment',
      spacedTenderNumber: 'WPSII/Q/2026/47',
      sheetType: 'it_related_items',
      openingDate: '2026-12-02',
      openingDateFormatted: '02.12.2026',
      openingTime: '10.00 A.M.',
      tableColumns: [],
      rowCount: 3,
      orientation: 'landscape',
      items: [{ description: 'Old Sheet Desktop', qty: '99', unit: 'Nos' }],
      tenderDetails: {
        tenderNumber: 'WPSII/Q/2026/47',
        description: 'Procurement of IT Equipment',
        items: [{ description: 'Tender Default Workstation', quantity: '10', unit: 'Nos' }]
      },
      committee: [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
        { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
      ],
      bidders: [
        {
          id: 'b_1',
          bidderId: 'b_1',
          name: 'Tech Solutions Ltd',
          address: 'No 10, Colombo 03',
          items: [
            {
              id: 'i1',
              description: 'Desktop Computer',
              qty: '2',
              unit: 'Nos',
              makeModel: 'Dell OptiPlex',
              unitPrice: '250000',
              totalExcl: '500000',
              totalVat: '90000',
              totalIncl: '590000',
              remarks: 'Stock available'
            },
            {
              id: 'i2',
              description: 'Laptop Computer',
              qty: '3',
              unit: 'Nos',
              makeModel: 'HP EliteBook',
              unitPrice: '300000',
              totalExcl: '900000',
              totalVat: '162000',
              totalIncl: '1062000',
              remarks: '1 wk delivery'
            },
            {
              id: 'i3',
              description: '24-inch Monitor',
              qty: '4',
              unit: 'Nos',
              makeModel: 'Dell P2422H',
              unitPrice: '65000',
              totalExcl: '260000',
              totalVat: '46800',
              totalIncl: '306800',
              remarks: '3 yr warranty'
            }
          ]
        },
        {
          id: 'b_2',
          bidderId: 'b_2',
          name: 'NextGen IT',
          address: 'Kandy',
          items: [
            {
              id: 'i4',
              description: 'Network Switch',
              qty: '5',
              unit: 'Nos',
              makeModel: 'Cisco CBS250',
              unitPrice: '80000',
              totalExcl: '400000',
              totalVat: '72000',
              totalIncl: '472000',
              remarks: '2 weeks delivery'
            }
          ]
        },
        {
          id: 'b_3',
          bidderId: 'b_3',
          name: 'Apex Systems',
          address: 'Galle',
          items: [
            {
              id: 'i5',
              description: 'Laser Printer',
              qty: '2',
              unit: 'Nos',
              makeModel: 'HP LaserJet Pro',
              unitPrice: '95000',
              totalExcl: '190000',
              totalVat: '34200',
              totalIncl: '224200',
              remarks: 'Toner included'
            },
            {
              id: 'i6',
              description: 'UPS 1.5kVA',
              qty: '6',
              unit: 'Nos',
              makeModel: 'APC Back-UPS',
              unitPrice: '42000',
              totalExcl: '252000',
              totalVat: '45360',
              totalIncl: '297360',
              remarks: 'Valid 90 days'
            }
          ]
        }
      ]
    };

    vi.spyOn(apiModule, 'apiFetch').mockImplementation(async (url: string) => {
      if (url.includes('/opening-sheet')) {
        return {
          ok: true,
          json: async () => mockSheet
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ data: [] })
      } as Response;
    });

    render(
      <MemoryRouter initialEntries={['/clerk/clerk1/tenders/tender-it-2/opening-sheet?template=it_related_items']}>
        <AuthProvider>
          <Routes>
            <Route
              path="/clerk/clerk1/tenders/:id/opening-sheet"
              element={<OpeningSheetEditor tenderId="tender-it-2" type="it_related_items" />}
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('ITEMS (3)')).toBeInTheDocument();
    });

    // Removed sheet-level "ITEM & QUANTITY" card must not appear; Table Designer is shown directly
    expect(screen.queryByText(/Prefilled from tender items; enter Qty here/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Item & Quantity$/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Table Designer — Columns/i)).toBeInTheDocument();

    // Total 6 rows (3 + 1 + 2) hint shown next to BIDDER DETAILS
    expect(screen.getByText(/6 item rows — Up to about \d+ rows fit on 1 page/)).toBeInTheDocument();

    const previewTable = document.querySelector('.it-equipment-table');
    expect(previewTable).not.toBeNull();

    // 6 table body rows (3 + 1 + 2), no dropped or extra grid rows
    const bodyRows = Array.from(previewTable!.querySelectorAll('tbody tr'));
    expect(bodyRows).toHaveLength(6);

    // Merged cells on row 0 of Bidder #1 ONLY for Name & Address (rowSpan=3); REMAKS is NOT merged
    const b0Name = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-name"]');
    const b0MergedRemarks = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-remarks"]');
    expect(b0Name).not.toBeNull();
    expect(b0MergedRemarks).toBeNull();
    expect(b0Name!.rowSpan).toBe(3);
    expect(b0Name!.textContent).toContain('Tech Solutions Ltd');
    expect(b0Name!.textContent).toContain('No 10, Colombo 03');

    // No false "Content too long for one page" warning when content fits cleanly
    expect(screen.queryByText(/Content too long for one page/i)).not.toBeInTheDocument();

    // Row 1 and Row 2 of Bidder #1 omit only Name & Address (8 item cols from Description to REMAKS vs 9 total cols)
    expect(bodyRows[0].querySelectorAll('td')).toHaveLength(9);
    expect(bodyRows[1].querySelectorAll('td')).toHaveLength(8);
    expect(bodyRows[2].querySelectorAll('td')).toHaveLength(8);

    // Per-item Remarks cells exist in every row
    expect(previewTable!.querySelector('[data-field="bidder-0-item-0-remarks"]')?.textContent).toBe('Stock available');
    expect(previewTable!.querySelector('[data-field="bidder-0-item-1-remarks"]')?.textContent).toBe('1 wk delivery');
    expect(previewTable!.querySelector('[data-field="bidder-0-item-2-remarks"]')?.textContent).toBe('3 yr warranty');

    // Bidder #3 (2 items) -> rowSpan=2 on row index 4 (9 tds), row index 5 has 8 tds
    const b2Name = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-2-name"]');
    expect(b2Name!.rowSpan).toBe(2);
    expect(bodyRows[4].querySelectorAll('td')).toHaveLength(9);
    expect(bodyRows[5].querySelectorAll('td')).toHaveLength(8);

    // Item-level data-field cells exist for all 3 items of Bidder #1 with formatted values and left-aligned descriptions
    const descCell3 = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-item-2-description"]');
    const qtyCell3 = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-item-2-qty"]');
    const inclCell3 = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-item-2-totalIncl"]');
    expect(descCell3?.textContent).toContain('24-inch Monitor');
    expect(qtyCell3?.textContent).toBe('4 Nos');
    expect(inclCell3?.textContent).toBe('306,800.00');
    expect(previewTable!.textContent).not.toContain('NaN');

    // Removed Auto toggles/badges from IT items; all money fields are independent editable inputs
    expect(screen.queryByText(/^Auto$/)).not.toBeInTheDocument();
    const moneyInputs = document.querySelectorAll<HTMLInputElement>('input[placeholder="0.00"]');
    // Bidder 1 has 3 items (12 inputs), Bidder 2 has 1 item (4), Bidder 3 has 2 items (8) -> 24 money inputs
    expect(moneyInputs.length).toBeGreaterThanOrEqual(24);
    expect(moneyInputs[0].readOnly).toBe(false);
    expect(moneyInputs[1].readOnly).toBe(false); // Total Price without VAT
    expect(moneyInputs[2].readOnly).toBe(false);
    expect(moneyInputs[3].readOnly).toBe(false); // Total Price with VAT

    // Typing Unit Price or Qty must NOT overwrite Total Excl or Total Incl
    fireEvent.change(moneyInputs[1], { target: { value: '510000' } });
    fireEvent.blur(moneyInputs[1]);
    fireEvent.change(moneyInputs[3], { target: { value: '600000' } });
    fireEvent.blur(moneyInputs[3]);
    fireEvent.change(moneyInputs[0], { target: { value: '275000' } });
    expect(moneyInputs[1].value).toBe('510,000.00');
    expect(moneyInputs[3].value).toBe('600,000.00');
    expect(previewTable!.querySelector('[data-field="bidder-0-item-0-totalExcl"]')?.textContent).toBe('510,000.00');
    expect(previewTable!.querySelector('[data-field="bidder-0-item-0-totalIncl"]')?.textContent).toBe('600,000.00');

    // Focusing an item input in the form highlights the matching preview cell, and Description is a plain input (no datalist)
    expect(document.querySelectorAll('datalist')).toHaveLength(0);
    const descInputs = document.querySelectorAll<HTMLInputElement>('input[placeholder="e.g. Desktop Computer"]');
    // descInputs[1] is Bidder 1 Item #2 (since sheet-level Item & Quantity box is removed)
    expect(descInputs[1].getAttribute('list')).toBeNull();
    expect(descInputs[1].getAttribute('autocomplete')).toBe('off');
    expect(descInputs[1].maxLength).toBe(300);

    fireEvent.focus(descInputs[1]);
    const item2DescCell = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-0-item-1-description"]');
    expect(item2DescCell?.className).toContain('outline-amber-400');

    // Exact typing preserved; trims only on blur; counter appears only > 250 chars
    fireEvent.change(descInputs[1], { target: { value: '  Laptop with trailing space  ' } });
    expect(descInputs[1].value).toBe('  Laptop with trailing space  ');
    expect(screen.queryByText(/\/300$/)).not.toBeInTheDocument();
    fireEvent.blur(descInputs[1]);
    expect(descInputs[1].value).toBe('Laptop with trailing space');

    const longText = 'X'.repeat(255);
    fireEvent.change(descInputs[1], { target: { value: longText } });
    expect(screen.getByText('255/300')).toBeInTheDocument();

    // Clicking "+ Add item row" on Bidder #2 (originally 1 item) grows preview to 7 rows
    // and initializes new item from tender.items[0].description with empty Qty & Unit="Nos" (not removed sheet-level card's qty=99)
    const addButtons = screen.getAllByRole('button', { name: /Add item row/i });
    fireEvent.click(addButtons[1]);
    await waitFor(() => {
      expect(previewTable!.querySelectorAll('tbody tr')).toHaveLength(7);
    });
    const addedItemDescCell = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-1-item-1-description"]');
    const addedItemQtyCell = previewTable!.querySelector<HTMLTableCellElement>('[data-field="bidder-1-item-1-qty"]');
    expect(addedItemDescCell?.textContent).toBe('Tender Default Workstation');
    expect(addedItemQtyCell?.textContent).toBe('');

    // BOC OFFICIALS footer stays present inside the page
    expect(screen.getByText('BOC OFFICIALS')).toBeInTheDocument();
  });

  it('buildItemRows flattens blocks (1, 3, 1, 2 items), handles empty items, and enforces max 10 items', () => {
    const mk = (desc: string, qty: number, up: number) => ({
      id: desc,
      description: desc,
      qty: String(qty),
      unit: 'Nos',
      makeModel: 'Dell',
      unitPrice: String(up),
      totalExcl: String(qty * up),
      totalVat: '0',
      totalIncl: String(qty * up)
    });

    const rows = buildItemRows([
      { name: 'B1', items: [mk('A1', 1, 100)] },
      { name: 'B2', items: [mk('B1', 1, 100), mk('B2', 2, 200), mk('B3', 3, 300)] },
      { name: 'B3', items: [] },
      { name: 'B4', items: [mk('D1', 1, 50), mk('D2', 2, 75)] }
    ]);

    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({ bidderIndex: 0, itemIndex: 0, isFirstOfBlock: true, blockSize: 1 });
    expect(rows[1]).toMatchObject({ bidderIndex: 1, itemIndex: 0, isFirstOfBlock: true, blockSize: 3 });
    expect(rows[3]).toMatchObject({ bidderIndex: 1, itemIndex: 2, isFirstOfBlock: false, isLastOfBlock: true, blockSize: 3 });
    expect(rows[4]).toMatchObject({ bidderIndex: 2, itemIndex: 0, isFirstOfBlock: true, blockSize: 1 });
    expect(rows[5]).toMatchObject({ bidderIndex: 3, itemIndex: 0, isFirstOfBlock: true, blockSize: 2 });

    const capped = buildItemRows([
      {
        name: 'MaxB',
        items: Array.from({ length: 12 }, (_, idx) => mk(`Item${idx + 1}`, 1, 100))
      }
    ]);
    expect(capped).toHaveLength(IT_MAX_ITEMS_PER_BIDDER);
    expect(capped[0].blockSize).toBe(10);
  });
});
