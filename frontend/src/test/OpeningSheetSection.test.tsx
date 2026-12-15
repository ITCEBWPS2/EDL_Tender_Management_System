import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OpeningSheetSection } from '../components/clerk/OpeningSheetSection';
import {
  getTemplateKeyForCategoryName,
  findCategoryIdForTemplateKey,
  normalizeTemplateKeyAlias,
  resolveOpeningSheetForTender,
} from '../config/categoryOpeningSheetMap';
import {
  getSection2DropdownEntries,
  getSidebarOpeningSheetEntries,
  hasOpeningSheetTemplate,
} from '../config/openingSheetRegistry';

const CATEGORIES = [
  { id: 'cat-1', name: 'Canteen' },
  { id: 'cat-2', name: 'Materials - Bolts & Nuts' },
  { id: 'cat-3', name: 'Materials - Circuit Breakers' },
  { id: 'cat-4', name: 'IT Equipment' },
  { id: 'cat-5', name: 'Other' },
  { id: 'cat-6', name: 'Civil' },
  { id: 'cat-7', name: 'Materials' },
  { id: 'cat-8', name: 'Janitorial' },
  { id: 'cat-9', name: 'Hiring Vehicle' },
  { id: 'cat-10', name: 'Renting Building' },
  { id: 'cat-11', name: 'Security' },
  { id: 'cat-12', name: 'Poles' },
  { id: 'cat-13', name: 'Unserviceable Items' },
];

describe('OpeningSheetSection & unified template registry', () => {
  it('maps both short DB category names and long labels consistently to canonical keys', () => {
    expect(getTemplateKeyForCategoryName('Renting Building')).toBe('building_rental');
    expect(getTemplateKeyForCategoryName('Hiring Vehicle')).toBe('vehicle_hiring');
    expect(getTemplateKeyForCategoryName('Security')).toBe('security_services');
    expect(getTemplateKeyForCategoryName('Security Services')).toBe('security_services');
    expect(getTemplateKeyForCategoryName('Janitorial')).toBe('janitorial_services');
    expect(getTemplateKeyForCategoryName('Janitorial Services')).toBe('janitorial_services');
    expect(getTemplateKeyForCategoryName('Canteen')).toBe('canteen_services');
    expect(getTemplateKeyForCategoryName('Canteen Services')).toBe('canteen_services');
    expect(getTemplateKeyForCategoryName('Civil')).toBe('civil_boq_numbered');
    expect(getTemplateKeyForCategoryName('Civil Works')).toBe('civil_boq_numbered');
    expect(getTemplateKeyForCategoryName('Materials')).toBe('circuit_breakers');
    expect(getTemplateKeyForCategoryName('Material Supplies')).toBe('circuit_breakers');
    expect(getTemplateKeyForCategoryName('Material 1')).toBe('circuit_breakers');
    expect(getTemplateKeyForCategoryName('Materials - Circuit Breakers')).toBe('circuit_breakers');
    expect(getTemplateKeyForCategoryName('Material 2')).toBe('bolts_nuts');
    expect(getTemplateKeyForCategoryName('Materials - Bolts & Nuts')).toBe('bolts_nuts');
    expect(getTemplateKeyForCategoryName('Poles')).toBe('poles_supply');
    expect(getTemplateKeyForCategoryName('Poles Supply')).toBe('poles_supply');
    expect(getTemplateKeyForCategoryName('IT Equipment')).toBe('it_related_items');
    expect(getTemplateKeyForCategoryName('Unserviceable Items')).toBe('lot_wise_bids');
    expect(getTemplateKeyForCategoryName('Other')).toBeNull();

    // Tolerant alias/label normalization
    expect(normalizeTemplateKeyAlias('canteen')).toBe('canteen_services');
    expect(normalizeTemplateKeyAlias('Canteen')).toBe('canteen_services');
    expect(normalizeTemplateKeyAlias('canteen services')).toBe('canteen_services');
    expect(normalizeTemplateKeyAlias('canteen-services')).toBe('canteen_services');
    expect(hasOpeningSheetTemplate('canteen_services')).toBe(true);
    expect(hasOpeningSheetTemplate('other')).toBe(false);

    // Reverse lookup for categories
    expect(findCategoryIdForTemplateKey('canteen_services', CATEGORIES)).toBe('cat-1');
    expect(findCategoryIdForTemplateKey('circuit_breakers', CATEGORIES)).toBe('cat-3');
    expect(findCategoryIdForTemplateKey('civil', CATEGORIES)).toBe('cat-6');
    expect(findCategoryIdForTemplateKey('material_supply', CATEGORIES)).toBe('cat-7');
    expect(findCategoryIdForTemplateKey('material_2', CATEGORIES)).toBe('cat-2');
    expect(findCategoryIdForTemplateKey('unserviceable_items', CATEGORIES)).toBe('cat-13');
  });

  it('uses canonical keys as option values matching sidebar items 1-to-1 and enables Open/Import for Canteen', () => {
    const sidebarKeys = getSidebarOpeningSheetEntries().map((e) => e.key);
    const dropdownTemplateKeys = getSection2DropdownEntries()
      .filter((e) => e.hasTemplate)
      .map((e) => e.key);
    const dropdownOptions = getSection2DropdownEntries();
    expect(dropdownTemplateKeys).toEqual(sidebarKeys);
    expect(dropdownOptions.some((o) => o.label === 'Materials')).toBe(false);
    expect(dropdownOptions.find((o) => o.label === 'Material 1')?.key).toBe('circuit_breakers');
    expect(dropdownOptions.find((o) => o.label === 'Material 2')?.key).toBe('bolts_nuts');

    const onTypeChange = vi.fn();
    render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetType="canteen_services"
        openingSheetTypeSource="auto"
        onOpeningSheetTypeChange={onTypeChange}
        onOpenSheet={vi.fn()}
        onImportSheet={vi.fn()}
      />
    );

    const select = screen.getByLabelText('Opening Sheet Type') as HTMLSelectElement;
    expect(select.value).toBe('canteen_services');
    expect(Array.from(select.options).find((o) => o.value === 'canteen_services')?.text).toBe('Canteen');
    expect(screen.queryByText(/No opening sheet template for/)).not.toBeInTheDocument();
    expect(screen.getByText('Auto-selected from category: Canteen')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import' })).not.toBeDisabled();

    fireEvent.change(select, { target: { value: 'it_related_items' } });
    expect(onTypeChange).toHaveBeenCalledWith('it_related_items');
  });

  it('disables Open and Import and shows unmapped hint for Other', () => {
    render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetType="other"
        openingSheetTypeSource="auto"
        onOpeningSheetTypeChange={vi.fn()}
        onOpenSheet={vi.fn()}
        onImportSheet={vi.fn()}
      />
    );

    expect(
      screen.getByText("No opening sheet template for 'Other'. Choose a type that has a sheet template.")
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });

  it('resolves legacy label-style and category-ID tenders to canonical keys and preserves unknown warnings', () => {
    expect(
      resolveOpeningSheetForTender({
        category: 'Canteen',
        openingSheetType: 'Canteen',
        categories: CATEGORIES,
      }).selectedKey
    ).toBe('canteen_services');

    expect(
      resolveOpeningSheetForTender({
        category: 'Canteen',
        openingSheetCategoryId: 'cat-1',
        openingSheetType: '',
        categories: CATEGORIES,
      }).selectedKey
    ).toBe('canteen_services');

    const onReset = vi.fn();
    const { rerender } = render(
      <OpeningSheetSection
        categories={CATEGORIES}
        openingSheetType="building_rental"
        openingSheetTypeSource="manual"
        selectedSection1CategoryName="Canteen"
        onResetToAuto={onReset}
        onOpeningSheetTypeChange={vi.fn()}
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
        onOpeningSheetTypeChange={vi.fn()}
      />
    );
    expect(screen.getByText('Unknown (legacy_unknown_val)')).toBeInTheDocument();
    expect(
      screen.getByText('Unknown (legacy_unknown_val) — Choose a type that has a sheet template.')
    ).toBeInTheDocument();
  });
});
