import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createDefaultSecuritySheetConfig } from '../config/securitySheetConfig';
import { SecuritySheetPreview } from '../components/clerk/SecuritySheetPreview';
import { FieldHighlightProvider } from '../context/FieldHighlightContext';
import {
  formatMoneyFixed2,
  normalizeStoredNumericOnBlur,
  resolveSecurityMergedTotal
} from '../utils/amountFormat';

describe('Security Services merged total rows & money formatting', () => {
  it('formats money values with western commas and exactly 2 decimals without NaN', () => {
    expect(formatMoneyFixed2('123000000')).toBe('123,000,000.00');
    expect(formatMoneyFixed2('98500.5')).toBe('98,500.50');
    expect(formatMoneyFixed2(-1250.5)).toBe('-1,250.50');
    expect(formatMoneyFixed2(0)).toBe('0.00');
    expect(formatMoneyFixed2('')).toBe('');
    expect(formatMoneyFixed2(null)).toBe('');
    expect(formatMoneyFixed2(undefined)).toBe('');
    expect(formatMoneyFixed2('NaN')).toBe('');
    expect(formatMoneyFixed2('-')).toBe('');

    expect(normalizeStoredNumericOnBlur('123,000,000')).toBe('123000000.00');
    expect(normalizeStoredNumericOnBlur('98500.5')).toBe('98500.50');
    expect(normalizeStoredNumericOnBlur('')).toBe('');
  });

  it('resolves totalRowB / totalRowD and legacy row_1_total / row_3_total', () => {
    const modernBidder = {
      values: { totalRowB: '123000000', totalRowD: '98500.5' }
    };
    expect(resolveSecurityMergedTotal(modernBidder, 1)).toBe('123000000');
    expect(resolveSecurityMergedTotal(modernBidder, 3)).toBe('98500.5');

    const legacyBidder = {
      row_1_total: '50000000'
    };
    expect(resolveSecurityMergedTotal(legacyBidder, 1)).toBe('50000000');
    expect(resolveSecurityMergedTotal(legacyBidder, 3)).toBe('');
  });

  it('renders centered formatted totals in Row B and Row D merged cells with data-field attributes', () => {
    const config = createDefaultSecuritySheetConfig();
    render(
      <FieldHighlightProvider>
        <SecuritySheetPreview
          config={config}
          tenderNumber="WPSII/T/2026/105"
          description="Provision of Security Services"
          openingTime="10.00 A.M."
          openingDate="11.12.2026"
          bidSecurityAmount="70,000.00"
          bidders={[
            {
              nameAndAddress: 'GuardTech Lanka (Pvt) Ltd\nColombo 05',
              duplicateReceived: 'Yes',
              values: {
                totalRowB: '123000000',
                totalRowD: '98500.5'
              },
              row_0_price_incl_epf: '-125.5',
              row_1_total: '123000000',
              row_3_total: '98500.5'
            }
          ]}
        />
      </FieldHighlightProvider>
    );

    const rowBCell = document.querySelector('[data-field="bidder-0-totalRowB"]');
    const rowDCell = document.querySelector('[data-field="bidder-0-totalRowD"]');
    expect(rowBCell).not.toBeNull();
    expect(rowDCell).not.toBeNull();
    expect(rowBCell?.textContent).toBe('123,000,000.00');
    expect(rowDCell?.textContent).toBe('98,500.50');
    expect(rowBCell?.className).toContain('sheet-cell-data');
    expect(rowBCell?.className).toContain('text-center');
    expect(rowBCell?.className).toContain('align-middle');
    expect(rowBCell?.className).toContain('whitespace-nowrap');
    expect(rowDCell?.className).toContain('sheet-cell-data');
    expect(rowDCell?.className).toContain('text-center');
    expect(rowDCell?.className).toContain('align-middle');
    expect(rowDCell?.className).toContain('whitespace-nowrap');

    // Negative value in Row A / computed column preserves negative formatting
    expect(screen.getByText('-125.50')).toBeInTheDocument();

    // Unfilled bidder #2 merged cells stay completely blank (never NaN or 0)
    const bidder2RowB = document.querySelector('[data-field="bidder-1-totalRowB"]');
    const bidder2RowD = document.querySelector('[data-field="bidder-1-totalRowD"]');
    expect(bidder2RowB?.textContent).toBe('');
    expect(bidder2RowD?.textContent).toBe('');
  });
});
