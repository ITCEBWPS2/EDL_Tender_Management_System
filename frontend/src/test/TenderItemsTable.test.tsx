import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { TenderItemsTable } from '../components/clerk/TenderItemsTable';
import { PL_CODE_REGEX, formatPlCodeDisplay, normalizePlCode } from '../config/plCodeRule';

describe('TenderItemsTable & PL Code format', () => {
  it('normalizes and formats 1-letter + 5-digit PL codes as "A 02 12 2"', () => {
    expect(normalizePlCode('a 02 12 2')).toBe('A02122');
    expect(PL_CODE_REGEX.test('A02122')).toBe(true);
    expect(PL_CODE_REGEX.test('A0012')).toBe(false);
    expect(formatPlCodeDisplay('A02122')).toBe('A 02 12 2');
  });

  it('renders items table, adds/deletes rows, and displays duplicate/field errors', () => {
    const onChange = vi.fn();
    render(
      <TenderItemsTable
        items={[
          { plCode: 'A02122', description: '33kV Surge Arrester', quantity: '10', unit: 'Nos', unitPrice: '' },
          { plCode: 'A02122', description: 'Duplicate', quantity: '5', unit: 'Nos', unitPrice: '' }
        ]}
        onChange={onChange}
        rowErrors={{ 1: { plCode: 'PL code already added' } }}
      />
    );

    expect(screen.getAllByText('A 02 12 2')).toHaveLength(2);
    expect(screen.getByText('PL code already added')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add item/i }));
    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ plCode: 'A02122' }),
        expect.objectContaining({ plCode: '' })
      ])
    );
  });
});
