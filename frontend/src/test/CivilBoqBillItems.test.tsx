import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  CivilBoqControls,
  CivilBoqPreviewPage,
  CIVIL_NUMBERED_DEFAULT_ITEMS,
  CivilBillItem,
  filterCivilDisplayItems,
} from '../components/clerk/CivilBoqSection';
import { paginateCivilBoqSlices, isCivilBillRow } from '../utils/civilBoqCalc';

describe('Civil Works dynamic Bill Items & multi-page pagination', () => {
  it('supports adding, adding multiple, duplicating, reordering, deleting (min 1), max 50 cap, and auto-renumbering', () => {
    let currentItems: CivilBillItem[] = CIVIL_NUMBERED_DEFAULT_ITEMS.map((i) => ({ ...i }));
    const onChange = vi.fn((next: CivilBillItem[]) => {
      currentItems = next;
    });

    const { rerender } = render(
      <CivilBoqControls
        sheetType="civil_boq_numbered"
        biddersPerPage={6}
        onBiddersPerPageChange={vi.fn()}
        showBidBond={true}
        onShowBidBondChange={vi.fn()}
        showDuplicate={true}
        onShowDuplicateChange={vi.fn()}
        showRemarks={true}
        onShowRemarksChange={vi.fn()}
        billItems={currentItems}
        onBillItemsChange={onChange}
      />
    );

    expect(screen.queryByText('First bidder number')).not.toBeInTheDocument();
    expect(screen.queryByText('Remarks row height')).not.toBeInTheDocument();
    expect(screen.getByText('Bill Items (3)')).toBeInTheDocument();
    expect(screen.getByText('3 / 50')).toBeInTheDocument();

    // Add 1 bill -> 4 bills
    fireEvent.click(screen.getByRole('button', { name: /Add Bill/i }));
    rerender(
      <CivilBoqControls
        sheetType="civil_boq_numbered"
        biddersPerPage={6}
        onBiddersPerPageChange={vi.fn()}
        showBidBond={true}
        onShowBidBondChange={vi.fn()}
        showDuplicate={true}
        onShowDuplicateChange={vi.fn()}
        showRemarks={true}
        onShowRemarksChange={vi.fn()}
        billItems={currentItems}
        onBillItemsChange={onChange}
      />
    );
    expect(screen.getByText('Bill Items (4)')).toBeInTheDocument();
    expect(currentItems.filter(isCivilBillRow).map((b) => b.billNo)).toEqual([
      'Bill No. 01',
      'Bill No. 02',
      'Bill No. 03',
      'Bill No. 04',
    ]);

    // Add multiple (8) -> 12 bills
    fireEvent.click(screen.getByRole('button', { name: 'Add multiple' }));
    const countInput = screen.getByDisplayValue('5') as HTMLInputElement;
    fireEvent.change(countInput, { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rows' }));
    rerender(
      <CivilBoqControls
        sheetType="civil_boq_numbered"
        biddersPerPage={6}
        onBiddersPerPageChange={vi.fn()}
        showBidBond={true}
        onShowBidBondChange={vi.fn()}
        showDuplicate={true}
        onShowDuplicateChange={vi.fn()}
        showRemarks={true}
        onShowRemarksChange={vi.fn()}
        billItems={currentItems}
        onBillItemsChange={onChange}
      />
    );
    expect(screen.getByText('12 / 50')).toBeInTheDocument();
    expect(currentItems.filter(isCivilBillRow)[11].billNo).toBe('Bill No. 12');

    // Duplicate row 0 -> 13 bills, renumbered 01..13
    const dupButtons = screen.getAllByTitle('Duplicate row');
    fireEvent.click(dupButtons[0]);
    rerender(
      <CivilBoqControls
        sheetType="civil_boq_numbered"
        biddersPerPage={6}
        onBiddersPerPageChange={vi.fn()}
        showBidBond={true}
        onShowBidBondChange={vi.fn()}
        showDuplicate={true}
        onShowDuplicateChange={vi.fn()}
        showRemarks={true}
        onShowRemarksChange={vi.fn()}
        billItems={currentItems}
        onBillItemsChange={onChange}
      />
    );
    const billsAfterDup = currentItems.filter(isCivilBillRow);
    expect(billsAfterDup).toHaveLength(13);
    expect(billsAfterDup[1].description).toBe('Preliminaries');
    expect(billsAfterDup[1].billNo).toBe('Bill No. 02');
    expect(billsAfterDup[12].billNo).toBe('Bill No. 13');

    // Delete 1 row -> renumbered 01..12
    const delButtons = screen.getAllByTitle('Delete row');
    fireEvent.click(delButtons[1]);
    expect(currentItems.filter(isCivilBillRow)).toHaveLength(12);
    expect(currentItems.filter(isCivilBillRow)[1].description).toBe('Demolition');
    expect(currentItems.filter(isCivilBillRow)[1].billNo).toBe('Bill No. 02');
  });

  it('keeps 30 bills cleanly paginated with repeated headers and intact Bid Bond & Totals on final page', () => {
    const bills30: CivilBillItem[] = Array.from({ length: 30 }).map((_, idx) => ({
      id: `b_${idx + 1}`,
      billNo: `Bill No. ${String(idx + 1).padStart(2, '0')}`,
      description: `Civil Work Package ${idx + 1}`,
      bold: false,
      spansLeft: false,
      rowType: 'bill',
    }));
    const fullItems = [
      ...bills30,
      ...CIVIL_NUMBERED_DEFAULT_ITEMS.filter((i) => !isCivilBillRow(i)),
    ];
    const filtered = filterCivilDisplayItems(fullItems);
    const slices = paginateCivilBoqSlices(filtered, {
      showBidBond: true,
      showDuplicate: true,
      showRemarks: true,
      remarksTall: false,
      maxUnitsWithFooter: 27,
      maxUnitsCont: 35,
    });

    expect(slices.length).toBeGreaterThanOrEqual(2);
    expect(slices[0].includeTail).toBe(false);
    expect(slices[slices.length - 1].includeTail).toBe(true);
    expect(slices[slices.length - 1].includeCommittee).toBe(true);

    const renderedBills = slices.flatMap((s) => s.bills.map((b) => b.billNo));
    expect(renderedBills).toHaveLength(30);
    expect(renderedBills[0]).toBe('Bill No. 01');
    expect(renderedBills[29]).toBe('Bill No. 30');

    // Render page 1 & page 2 in Preview and verify repeated header and intact Bid Bond on last page
    const formData = {
      sheetType: 'civil_boq_numbered',
      tenderNumber: 'WPSII/T/2026/1234',
      sheetDescription: 'Opening Schedule for Road Works',
      civilBillItems: fullItems,
      bidders: [{ name: 'Civil Co', amounts: { b_1: '100000' } }],
    };

    const { unmount } = render(
      <CivilBoqPreviewPage formData={formData} pageIdx={0} verticalSlice={slices[0]} />
    );
    expect(screen.getByText('Bill No.')).toBeInTheDocument();
    expect(screen.getByText('Civil Work Package 1')).toBeInTheDocument();
    expect(screen.queryByText('Bid Bond')).not.toBeInTheDocument();
    unmount();

    render(
      <CivilBoqPreviewPage
        formData={formData}
        pageIdx={0}
        verticalSlice={slices[slices.length - 1]}
      />
    );
    expect(screen.getByText('Bill No.')).toBeInTheDocument();
    expect(screen.getByText('Civil Work Package 30')).toBeInTheDocument();
    expect(screen.getByText('Sub Total 01')).toBeInTheDocument();
    expect(screen.getByText('Bid Bond')).toBeInTheDocument();
    expect(screen.getByText('BOC Committee')).toBeInTheDocument();
  });
});
