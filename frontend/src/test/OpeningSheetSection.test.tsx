import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OpeningSheetSection } from '../components/clerk/OpeningSheetSection';
import {
  getTemplateKeyForCategoryName,
  findCategoryIdForTemplateKey,
} from '../config/categoryOpeningSheetMap';

const CATEGORIES = [
  { id: 'cat-1', name: 'Canteen Services' },
  { id: 'cat-2', name: 'Materials - Bolts & Nuts' },
  { id: 'cat-3', name: 'Materials - Circuit Breakers' },
  { id: 'cat-4', name: 'IT Equipment' },
  { id: 'cat-5', name: 'Other' },
  { id: 'cat-6', name: 'Civil Works' },
  { id: 'cat-7', name: 'Material Supplies' },
  { id: 'cat-8', name: 'Janitorial Services' },
  { id: 'cat-9', name: 'Hiring Vehicle' },
  { id: 'cat-10', name: 'Renting Building' },
  { id: 'cat-11', name: 'Security Services' },
  { id: 'cat-12', name: 'Materials - Poles' },
  { id: 'cat-13', name: 'Unserviceable Items' },
];

describe('OpeningSheetSection & exact category mapping', () => {
  it('maps all 13 categories accurately and resolves legacy template keys back to category IDs', () => {
    expect(getTemplateKeyForCategoryName('Renting Building')).toBe('building_rental');
    expect(getTemplateKeyForCategoryName('Hiring Vehicle')).toBe('vehicle_hiring');
    expect(getTemplateKeyForCategoryName('Security Services')).toBe('security_services');
    expect(getTemplateKeyForCategoryName('Janitorial Services')).toBe('janitorial_services');
    expect(getTemplateKeyForCategoryName('Canteen Services')).toBe('canteen_services');
    expect(getTemplateKeyForCategoryName('Civil Works')).toBe('civil_boq_numbered');
    expect(getTemplateKeyForCategoryName('Materials - Poles')).toBe('poles_supply');
    expect(getTemplateKeyForCategoryName('Materials - Circuit Breakers')).toBe('circuit_breakers');
    expect(getTemplateKeyForCategoryName('Materials - Bolts & Nuts')).toBe('bolts_nuts');
    expect(getTemplateKeyForCategoryName('Material Supplies')).toBe('material_1');
    expect(getTemplateKeyForCategoryName('Material 1')).toBe('material_1');
    expect(getTemplateKeyForCategoryName('Material 2')).toBe('material_2');
    expect(getTemplateKeyForCategoryName('IT Equipment')).toBe('it_related_items');
    expect(getTemplateKeyForCategoryName('Unserviceable Items')).toBe('lot_wise_bids');
    expect(getTemplateKeyForCategoryName('Other')).toBeNull();

    // Reverse lookup for legacy tenders stored with template keys or aliases
    expect(findCategoryIdForTemplateKey('circuit_breakers', CATEGORIES)).toBe('cat-3');
    expect(findCategoryIdForTemplateKey('civil', CATEGORIES)).toBe('cat-6');
    expect(findCategoryIdForTemplateKey('material_supply', CATEGORIES)).toBe('material_1');
    expect(findCategoryIdForTemplateKey('materials_supply', CATEGORIES)).toBe('material_1');
    expect(findCategoryIdForTemplateKey('material_2', CATEGORIES)).toBe('material_2');
    expect(findCategoryIdForTemplateKey('unserviceable_items', CATEGORIES)).toBe('cat-13');
  });

  it('replaces Material Supplies with Material 1 and Material 2 in Section 2 dropdown and shows Auto-selected hint', () => {
    const onChange = vi.fn();
    render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetCategoryId="cat-3"
        openingSheetType="circuit_breakers"
        openingSheetTypeSource="auto"
        onOpeningSheetCategoryChange={onChange}
        onOpenSheet={vi.fn()}
        onImportSheet={vi.fn()}
      />
    );

    const select = screen.getByLabelText('Opening Sheet Type') as HTMLSelectElement;
    const optionLabels = Array.from(select.options).map((o) => o.text);
    const expectedLabels = CATEGORIES.flatMap((c) =>
      c.name === 'Material Supplies' ? ['Material 1', 'Material 2'] : [c.name]
    );
    expect(optionLabels).toEqual(['Select Opening Sheet Type', ...expectedLabels]);
    expect(select.value).toBe('cat-3');
    expect(screen.getByText('Auto-selected from category: Materials - Circuit Breakers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import' })).not.toBeDisabled();

    fireEvent.change(select, { target: { value: 'material_2' } });
    expect(onChange).toHaveBeenCalledWith('material_2');
  });

  it('disables Open and Import and shows unmapped hint for Other', () => {
    render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetCategoryId="cat-5"
        openingSheetType=""
        openingSheetTypeSource="auto"
        onOpeningSheetCategoryChange={vi.fn()}
        onOpenSheet={vi.fn()}
        onImportSheet={vi.fn()}
      />
    );

    expect(screen.getByText("No opening sheet template for 'Other'")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });

  it('shows Manual badge + Reset to auto link and Unknown fallback option when stored ID is unrecognized', () => {
    const onReset = vi.fn();
    const { rerender } = render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetCategoryId="cat-10"
        openingSheetType="building_rental"
        openingSheetTypeSource="manual"
        selectedSection1CategoryName="Materials - Circuit Breakers"
        onResetToAuto={onReset}
        onOpeningSheetCategoryChange={vi.fn()}
      />
    );

    expect(screen.getByText('Manual')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to auto' }));
    expect(onReset).toHaveBeenCalledTimes(1);

    rerender(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetCategoryId="legacy_unknown_val"
        openingSheetType=""
        openingSheetTypeSource="auto"
        onOpeningSheetCategoryChange={vi.fn()}
      />
    );
    expect(screen.getByText('Unknown (legacy_unknown_val)')).toBeInTheDocument();
    expect(
      screen.getByText('Unknown (legacy_unknown_val) — please choose a valid category.')
    ).toBeInTheDocument();
  });
});
