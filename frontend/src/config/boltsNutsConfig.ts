export interface BoltsColumnDef {
  id: string;
  key: string;
  label: string;
  widthPct: number;
  rowSpan?: number;
  group?: string;
  visible?: boolean;
  mergeRows?: boolean;
  locked?: boolean;
  isCustom?: boolean;
}

export interface BoltsConfig {
  columns: BoltsColumnDef[];
}

export interface BoltsItemRow {
  plCode?: string;
  plCodeDisplay?: string;
  description: string;
  qty: string;
  unit?: string;
}

export const DEFAULT_BOLTS_NUTS_ITEMS: BoltsItemRow[] = [
  { description: 'Washer G.I. 16mm', qty: '13,000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 120x16mm', qty: '20,000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 250x16mm', qty: '3,000', unit: 'Nos' },
  { description: 'Bolts & Nuts G.I. 300x16mm', qty: '1,750', unit: 'Nos' },
];

export const DEFAULT_BOLTS_COLUMNS: BoltsColumnDef[] = [
  { id: 'offer_no', key: 'offer_no', label: 'Offer No', widthPct: 3.5, rowSpan: 2, visible: true, mergeRows: true, locked: true },
  { id: 'bidder_name_address', key: 'bidder_name_address', label: "Bidder's Name & Address", widthPct: 15.0, rowSpan: 2, visible: true, mergeRows: true, locked: true },
  { id: 'item_name', key: 'item_name', label: 'Item Name', widthPct: 16.0, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'total_qty', key: 'total_qty', label: 'Total Quantity (Nos)', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'make_model', key: 'make_model', label: 'Make/Model', widthPct: 6.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'unit_price_excl_vat', key: 'unit_price_excl_vat', label: 'Unit Price Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'total_amount_excl_vat', key: 'total_amount_excl_vat', label: 'Total Amount Excluding VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'total_vat_component', key: 'total_vat_component', label: 'Total VAT Component Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'total_amount_incl_vat', key: 'total_amount_incl_vat', label: 'Total Amount Including VAT Rs.', widthPct: 7.5, rowSpan: 2, visible: true, mergeRows: false },
  { id: 'bank_piv', key: 'bank_piv', group: 'bid_security', label: 'Bank/PIV', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
  { id: 'bond_no', key: 'bond_no', group: 'bid_security', label: 'Bond No', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
  { id: 'bid_bond_expired_on', key: 'bid_bond_expired_on', group: 'bid_security', label: 'Bid Bond Expired on', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
  { id: 'no_of_pages', key: 'no_of_pages', group: 'bid_security', label: 'No of Pages', widthPct: 4.5, rowSpan: 1, visible: true, mergeRows: false },
  { id: 'remarks', key: 'remarks', label: 'Remarks', widthPct: 5.5, rowSpan: 2, visible: true, mergeRows: false },
];

export function createDefaultBoltsConfig(): BoltsConfig {
  return {
    columns: DEFAULT_BOLTS_COLUMNS.map((c) => ({ ...c })),
  };
}

export function normalizeBoltsColumnWidths(columns?: BoltsColumnDef[] | null): BoltsColumnDef[] {
  const list = Array.isArray(columns) && columns.length > 0 ? columns : DEFAULT_BOLTS_COLUMNS;
  const visible = list.filter((c) => c && c.visible !== false);
  const target = visible.length > 0 ? visible : DEFAULT_BOLTS_COLUMNS;
  const totalShare = target.reduce((sum, c) => sum + Math.max(0.5, Number(c.widthPct) || 5), 0);
  if (totalShare <= 0) {
    const eq = 100 / target.length;
    return target.map((c) => ({ ...c, widthPct: eq }));
  }
  return target.map((c) => ({
    ...c,
    widthPct: (Math.max(0.5, Number(c.widthPct) || 5) / totalShare) * 100,
  }));
}

export const BOLTS_NUTS_COL_PCT = normalizeBoltsColumnWidths(DEFAULT_BOLTS_COLUMNS).map((c) => c.widthPct);

export function formatBoltsQuantity(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  const str = String(val).trim();
  if (!str) return '';
  const cleaned = str.replace(/,/g, '');
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return num.toLocaleString('en-US');
    }
  }
  return str;
}

export function parseBoltsNumeric(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatBoltsMoney(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  if (!str) return '';
  const num = parseBoltsNumeric(str);
  if (num === null) return str;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function computeBoltsRowFinancials(item: Partial<BoltsItemRow>, itemVal: any) {
  const iv = itemVal || {};
  const qtyNum = parseBoltsNumeric(item?.qty);
  const unitExclRaw = iv.unitPriceExcl ?? iv.unitPrice ?? '';
  const unitExclNum = parseBoltsNumeric(unitExclRaw);

  const rawTotalExcl = iv.totalExcl;
  let totalExclNum = parseBoltsNumeric(rawTotalExcl);
  let totalExcl =
    rawTotalExcl !== undefined && rawTotalExcl !== null && String(rawTotalExcl).trim() !== ''
      ? formatBoltsMoney(rawTotalExcl)
      : '';
  const hasExplicitExclOverride = Boolean(iv.totalExclOverride) && totalExcl !== '';
  if (!hasExplicitExclOverride) {
    if (qtyNum !== null && unitExclNum !== null) {
      totalExclNum = qtyNum * unitExclNum;
      totalExcl = formatBoltsMoney(totalExclNum);
    } else if (!totalExcl) {
      totalExcl = '';
    }
  }

  const rawTotalVat = iv.totalVat ?? iv.vatAmount;
  const totalVatNum = parseBoltsNumeric(rawTotalVat);
  const totalVat =
    rawTotalVat !== undefined && rawTotalVat !== null && String(rawTotalVat).trim() !== ''
      ? formatBoltsMoney(rawTotalVat)
      : '';

  const rawTotalIncl = iv.totalIncl;
  const explicitInclOverride =
    Boolean(iv.totalInclOverride) &&
    rawTotalIncl !== undefined &&
    rawTotalIncl !== null &&
    String(rawTotalIncl).trim() !== '';
  let totalIncl = explicitInclOverride ? formatBoltsMoney(rawTotalIncl) : '';
  if (!explicitInclOverride) {
    if (totalExclNum !== null && totalVatNum !== null) {
      totalIncl = formatBoltsMoney(totalExclNum + totalVatNum);
    } else if (totalExclNum !== null && totalExcl !== '') {
      totalIncl = formatBoltsMoney(totalExclNum);
    } else if (rawTotalIncl !== undefined && rawTotalIncl !== null && String(rawTotalIncl).trim() !== '') {
      totalIncl = formatBoltsMoney(rawTotalIncl);
    }
  }

  return {
    makeModel: iv.makeModel ? String(iv.makeModel) : '',
    unitPriceExcl: formatBoltsMoney(unitExclRaw),
    totalExcl,
    totalVat,
    totalIncl,
  };
}
