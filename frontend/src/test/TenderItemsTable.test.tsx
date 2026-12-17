import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { useState } from 'react';
import { TenderItemsTable, TenderItemRow } from '../components/clerk/TenderItemsTable';
import { PL_CODE_REGEX, PL_CODE_ERROR_MESSAGE, formatPlCodeDisplay, normalizePlCode, isValidPlCode } from '../config/plCodeRule';
import * as apiModule from '../utils/api';

function Harness({ initial }: { initial: TenderItemRow[] }) {
  const [items, setItems] = useState<TenderItemRow[]>(initial);
  return <TenderItemsTable items={items} onChange={setItems} />;
}

describe('TenderItemsTable & PL Code Catalogue Combobox', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('normalizes and formats 1-letter + 5-digit PL codes as "A 02 12 2" and rejects 4-digit codes', () => {
    expect(normalizePlCode('a 02 12 2')).toBe('A02122');
    expect(isValidPlCode('a 02 11 2')).toBe(true);
    expect(PL_CODE_REGEX.test('A02122')).toBe(true);
    expect(PL_CODE_REGEX.test('A02112')).toBe(true);
    expect(isValidPlCode('A0211')).toBe(false);
    expect(isValidPlCode('AA02112')).toBe(false);
    expect(isValidPlCode('0211A')).toBe(false);
    expect(isValidPlCode('')).toBe(false);
    expect(PL_CODE_REGEX.test('A0012')).toBe(false);
    expect(PL_CODE_ERROR_MESSAGE).toBe('PL Code must be one letter followed by 5 digits (for example A02122)');
    expect(formatPlCodeDisplay('A02122')).toBe('A 02 12 2');
  });

  it('renders only PL Code, Description, Unit Price columns (no Qty/Unit) and shows duplicate error', () => {
    const onChange = vi.fn();
    render(
      <TenderItemsTable
        items={[
          { plCode: 'A02122', description: '33kV Surge Arrester', unitPrice: '' },
          { plCode: 'A02122', description: 'Duplicate', unitPrice: '' }
        ]}
        onChange={onChange}
        rowErrors={{ 1: { plCode: 'PL code already added' } }}
      />
    );

    const headers = screen.getAllByRole('columnheader').map((el) => el.textContent?.trim());
    expect(headers).toEqual(['#', 'PL Code *', 'Description *', 'Unit Price', '']);
    expect(screen.queryByText('Qty')).not.toBeInTheDocument();
    expect(screen.queryByText('Unit')).not.toBeInTheDocument();

    expect(screen.getAllByText('A 02 12 2')).toHaveLength(2);
    expect(screen.getAllByText('PL code already added').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Add item/i }));
    expect(onChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ plCode: 'A02122' }),
        expect.objectContaining({ plCode: '' })
      ])
    );
  });

  it('searches /api/pl-codes, auto-fills Description & Unit Price on Enter, and supports Reset to catalogue', async () => {
    const fetchSpy = vi.spyOn(apiModule, 'apiFetch').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/pl-codes?search=pole')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              plCode: 'A02122',
              plCodeDisplay: 'A 02 12 2',
              description: 'Poles - R.C. 8.3 m 500kg',
              price: 66977
            }
          ]
        } as any;
      }
      return { ok: false, status: 404, json: async () => ({}) } as any;
    });

    render(<Harness initial={[{ plCode: '', description: '', unitPrice: '' }]} />);

    const combobox = screen.getByRole('combobox');
    fireEvent.focus(combobox);
    fireEvent.change(combobox, { target: { value: 'pole' } });

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith('/api/pl-codes?search=pole&limit=20');
    });

    const option = await screen.findByRole('option');
    expect(option).toHaveTextContent('A 02 12 2');
    expect(option).toHaveTextContent('Poles - R.C. 8.3 m 500kg');
    expect(option).toHaveTextContent('66,977.00');
    expect(
      screen.getByText('Not in the catalogue? Type the full code and press Enter to add it manually')
    ).toBeInTheDocument();

    // Select via keyboard Enter
    fireEvent.keyDown(combobox, { key: 'Enter' });

    const descInput = screen.getByPlaceholderText('Item description') as HTMLInputElement;
    const priceInput = screen.getByPlaceholderText('Optional') as HTMLInputElement;

    expect(descInput.value).toBe('Poles - R.C. 8.3 m 500kg');
    expect(priceInput.value).toBe('66,977.00');
    expect(screen.getByText('From catalogue')).toBeInTheDocument();

    // Edit description -> "Reset to catalogue" appears and restores original values
    fireEvent.change(descInput, { target: { value: 'Edited Pole Description' } });
    expect(descInput.value).toBe('Edited Pole Description');
    const resetBtn = screen.getByRole('button', { name: /Reset to catalogue/i });
    fireEvent.click(resetBtn);
    expect(descInput.value).toBe('Poles - R.C. 8.3 m 500kg');
  });

  it('shows "Not in catalogue" amber note for manual valid PL code not found in backend', async () => {
    vi.spyOn(apiModule, 'apiFetch').mockImplementation(async (url: string) => {
      if (url.startsWith('/api/pl-codes?')) {
        return { ok: true, status: 200, json: async () => [] } as any;
      }
      return { ok: false, status: 404, json: async () => ({ message: 'PL Code not found' }) } as any;
    });

    render(<Harness initial={[{ plCode: '', description: '', unitPrice: '' }]} />);

    const combobox = screen.getByRole('combobox');
    fireEvent.focus(combobox);
    fireEvent.change(combobox, { target: { value: 'b 12 34 5' } });
    fireEvent.blur(combobox);

    await waitFor(() => {
      expect(screen.getByText('Not in catalogue')).toBeInTheDocument();
    });
    expect(screen.getByText('B 12 34 5')).toBeInTheDocument();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 270));
    });
  });
});
