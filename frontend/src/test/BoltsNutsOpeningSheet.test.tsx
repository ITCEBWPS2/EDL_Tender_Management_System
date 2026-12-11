import { describe, it, expect } from 'vitest';
import {
  DEFAULT_BOLTS_COLUMNS,
  normalizeBoltsColumnWidths,
  formatBoltsQuantity,
  computeBoltsRowFinancials,
  createDefaultBoltsConfig,
} from '../config/boltsNutsConfig';
import {
  normalizeTemplateKeyAlias,
  getTemplateKeyForCategoryName,
} from '../config/categoryOpeningSheetMap';

describe('Bolts & Nuts (Materials 2) shared config and calculations', () => {
  it('defines 14 columns and normalizes visible widths to 100% for default, hidden, and added custom columns', () => {
    expect(DEFAULT_BOLTS_COLUMNS).toHaveLength(14);
    expect(DEFAULT_BOLTS_COLUMNS.filter((c) => c.group === 'bid_security')).toHaveLength(4);
    expect(DEFAULT_BOLTS_COLUMNS.every((c) => (c.key === 'offer_no' || c.key === 'bidder_name_address' ? c.mergeRows === true : c.mergeRows === false))).toBe(true);

    const normalizedDefault = normalizeBoltsColumnWidths(DEFAULT_BOLTS_COLUMNS);
    const sumDefault = normalizedDefault.reduce((s, c) => s + c.widthPct, 0);
    expect(sumDefault).toBeCloseTo(100, 6);

    const withHidden = createDefaultBoltsConfig().columns.map((c) =>
      c.key === 'remarks' ? { ...c, visible: false } : c
    );
    const normalizedHidden = normalizeBoltsColumnWidths(withHidden);
    expect(normalizedHidden).toHaveLength(13);
    expect(normalizedHidden.reduce((s, c) => s + c.widthPct, 0)).toBeCloseTo(100, 6);

    const withCustom = [
      ...createDefaultBoltsConfig().columns,
      { id: 'custom_1', key: 'custom_1', label: 'Delivery', widthPct: 5, rowSpan: 2, visible: true, mergeRows: false, isCustom: true },
    ];
    const normalizedCustom = normalizeBoltsColumnWidths(withCustom);
    expect(normalizedCustom).toHaveLength(15);
    expect(normalizedCustom.reduce((s, c) => s + c.widthPct, 0)).toBeCloseTo(100, 6);
  });

  it('formats quantities with thousands separators and never returns NaN', () => {
    expect(formatBoltsQuantity('13000')).toBe('13,000');
    expect(formatBoltsQuantity('20000')).toBe('20,000');
    expect(formatBoltsQuantity('3000')).toBe('3,000');
    expect(formatBoltsQuantity('1750')).toBe('1,750');
    expect(formatBoltsQuantity('')).toBe('');
    expect(formatBoltsQuantity(null)).toBe('');
    expect(formatBoltsQuantity('invalid')).toBe('invalid');
    expect(formatBoltsQuantity('abc')).not.toContain('NaN');
  });

  it('computes Total Excl and Total Incl automatically, supports manual override, and never produces NaN', () => {
    const autoFin = computeBoltsRowFinancials(
      { description: 'Washer G.I. 16mm', qty: '13,000' },
      { makeModel: 'MK-1', unitPriceExcl: '25.50', totalVat: '15000' }
    );
    expect(autoFin.makeModel).toBe('MK-1');
    expect(autoFin.unitPriceExcl).toBe('25.50');
    expect(autoFin.totalExcl).toBe('331,500.00');
    expect(autoFin.totalVat).toBe('15,000.00');
    expect(autoFin.totalIncl).toBe('346,500.00');

    const overriddenFin = computeBoltsRowFinancials(
      { description: 'Washer G.I. 16mm', qty: '13,000' },
      { unitPriceExcl: '25.50', totalExclOverride: true, totalExcl: '340000', totalVat: '10000', totalInclOverride: true, totalIncl: '355000' }
    );
    expect(overriddenFin.totalExcl).toBe('340,000.00');
    expect(overriddenFin.totalIncl).toBe('355,000.00');

    const badFin = computeBoltsRowFinancials(
      { description: 'Washer', qty: 'N/A' },
      { unitPriceExcl: 'abc', totalVat: '--' }
    );
    expect(badFin.totalExcl).not.toContain('NaN');
    expect(badFin.totalIncl).not.toContain('NaN');
  });

  it('aliases material_2 and Materials - Bolts & Nuts cleanly to bolts_nuts', () => {
    expect(normalizeTemplateKeyAlias('material_2')).toBe('bolts_nuts');
    expect(normalizeTemplateKeyAlias('material-2')).toBe('bolts_nuts');
    expect(normalizeTemplateKeyAlias('bolts-nuts')).toBe('bolts_nuts');
    expect(getTemplateKeyForCategoryName('Materials - Bolts & Nuts')).toBe('bolts_nuts');
    expect(getTemplateKeyForCategoryName('Material 2')).toBe('bolts_nuts');
  });
});
