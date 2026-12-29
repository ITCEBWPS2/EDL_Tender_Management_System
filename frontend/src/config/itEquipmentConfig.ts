export interface ItColumnDef {
  id: string;
  key: string;
  label: string;
  widthPct: number;
  rowSpan?: number;
  visible?: boolean;
  mergeRows?: boolean;
  locked?: boolean;
  isCustom?: boolean;
  type?: 'text' | 'number' | 'currency' | 'remarks' | 'bidder_name';
  align?: 'left' | 'center' | 'right';
}

export const IT_MULTI_ITEM_CONFIG = {
  multiItemRows: true,
  itemColumns: [
    'description',
    'qty',
    'make_model',
    'unit_price_no_vat',
    'total_price_no_vat',
    'total_vat',
    'total_price_with_vat',
    'remarks'
  ],
  bidderColumns: ['bidder_name_address']
} as const;

export interface ItConfig {
  columns: ItColumnDef[];
}

export interface ItBidderItem {
  id: string;
  description: string;
  qty: string;
  unit: string;
  makeModel: string;
  unitPrice: string;
  totalExcl: string;
  totalVat: string;
  totalIncl: string;
  remarks?: string;
  customValues?: Record<string, string>;
}

export interface ItComputedFinancials {
  description: string;
  qty: string;
  unit: string;
  qtyWithUnit: string;
  makeModel: string;
  unitPrice: string;
  totalExcl: string;
  totalVat: string;
  totalIncl: string;
  remarks: string;
}

export const IT_MAX_ITEMS_PER_BIDDER = 10;
export const IT_MAX_ROWS_TOTAL = 30;
export const IT_ESTIMATED_ROWS_FIT = 14;

export const DEFAULT_IT_COLUMNS: ItColumnDef[] = [
  {
    id: 'bidder_name_address',
    key: 'bidder_name_address',
    label: 'NAME & ADDRESS OF THE BIDDER',
    widthPct: 25.0,
    rowSpan: 1,
    visible: true,
    mergeRows: true,
    locked: true,
    type: 'bidder_name',
    align: 'left'
  },
  {
    id: 'description',
    key: 'description',
    label: 'Description of Items',
    widthPct: 12.0,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    locked: true,
    type: 'text',
    align: 'left'
  },
  {
    id: 'qty',
    key: 'qty',
    label: 'Qty',
    widthPct: 4.5,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'text',
    align: 'center'
  },
  {
    id: 'make_model',
    key: 'make_model',
    label: 'Make/Model',
    widthPct: 8.0,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'text',
    align: 'center'
  },
  {
    id: 'unit_price_no_vat',
    key: 'unit_price_no_vat',
    label: 'Unit Price without VAT Rs.',
    widthPct: 9.5,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'currency',
    align: 'right'
  },
  {
    id: 'total_price_no_vat',
    key: 'total_price_no_vat',
    label: 'Total Price without VAT Rs.',
    widthPct: 10.5,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'currency',
    align: 'right'
  },
  {
    id: 'total_vat',
    key: 'total_vat',
    label: 'Total VAT Rs.',
    widthPct: 8.5,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'currency',
    align: 'right'
  },
  {
    id: 'total_price_with_vat',
    key: 'total_price_with_vat',
    label: 'Total Price with VAT',
    widthPct: 11.0,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'currency',
    align: 'right'
  },
  {
    id: 'remarks',
    key: 'remarks',
    label: 'REMAKS',
    widthPct: 11.0,
    rowSpan: 1,
    visible: true,
    mergeRows: false,
    type: 'remarks',
    align: 'left'
  }
];

export const IT_COL_PCT: number[] = DEFAULT_IT_COLUMNS.map((c) => c.widthPct);

export function createDefaultItConfig(): ItConfig {
  return {
    columns: DEFAULT_IT_COLUMNS.map((c) => ({ ...c }))
  };
}

export function normalizeItColumnWidths(
  columns: ItColumnDef[],
  fallbackCols: ItColumnDef[] = DEFAULT_IT_COLUMNS
): ItColumnDef[] {
  const source = Array.isArray(columns) && columns.length > 0 ? columns : fallbackCols;
  const visible = source.filter((c) => c && c.visible !== false);
  const sum = visible.reduce((acc, c) => acc + (Number(c.widthPct) || 0), 0);
  if (visible.length === 0 || sum <= 0) return source.map((c) => ({ ...c }));
  const scale = 100 / sum;
  return source.map((c) => {
    if (!c || c.visible === false) return { ...c };
    const nextW = Number(((Number(c.widthPct) || 0) * scale).toFixed(2));
    return { ...c, widthPct: nextW };
  });
}

export function resolveMultiItemColumns(
  customConfig?: ItConfig | null,
  fallback: ItColumnDef[] = DEFAULT_IT_COLUMNS
): ItColumnDef[] {
  const raw =
    Array.isArray(customConfig?.columns) && customConfig!.columns.length > 0
      ? customConfig!.columns
      : fallback;
  return normalizeItColumnWidths(raw, fallback);
}

export function parseItNumeric(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const cleaned = String(val)
    .replace(/^\s*(?:Rs\.?|LKR)\s*/i, '')
    .replace(/\s*\/-\s*$/, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatItMoney(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  if (!str || str.toLowerCase() === 'nan') return '';
  const num = parseItNumeric(str);
  if (num === null) return str;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatItQtyWithUnit(qty: unknown, unit: unknown = 'Nos'): string {
  const qStr = qty !== undefined && qty !== null ? String(qty).trim() : '';
  const uStr = unit !== undefined && unit !== null ? String(unit).trim() : '';
  if (!qStr) return '';
  return uStr ? `${qStr} ${uStr}` : qStr;
}

export function createItItemId(_seed = ''): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function syncFirstItItemToFlatFields<T extends Record<string, any>>(bidder: T): T {
  if (!bidder || typeof bidder !== 'object') return bidder;
  const first = Array.isArray(bidder.items) && bidder.items.length > 0 ? bidder.items[0] : null;
  if (!first) return bidder;
  const fin = computeItItemFinancials(first);
  const firstRemarks = String(first.remarks ?? '');
  const nextValues = {
    ...(bidder.values && typeof bidder.values === 'object' ? bidder.values : {}),
    itemDescription: first.description || '',
    qty: first.qty || '',
    unit: first.unit || 'Nos',
    makeModel: first.makeModel || '',
    unitPriceWithoutVat: fin.unitPrice || String(first.unitPrice || ''),
    totalPriceWithoutVat: fin.totalExcl || '',
    totalVat: fin.totalVat || String(first.totalVat || ''),
    totalPriceWithVat: fin.totalIncl || '',
    remarks: firstRemarks
  };
  return {
    ...bidder,
    itemDescription: first.description || '',
    qty: first.qty || '',
    unit: first.unit || 'Nos',
    makeModel: first.makeModel || '',
    unitPriceWithoutVat: fin.unitPrice || String(first.unitPrice || ''),
    totalPriceWithoutVat: fin.totalExcl || '',
    totalVat: fin.totalVat || String(first.totalVat || ''),
    totalPriceWithVat: fin.totalIncl || '',
    remarks: firstRemarks,
    values: nextValues
  };
}

export function createEmptyItItem(
  defaultItem?: { description?: string; qty?: string; unit?: string } | null,
  seed = ''
): ItBidderItem {
  return {
    id: createItItemId(seed),
    description: String(defaultItem?.description ?? ''),
    qty: defaultItem?.qty !== undefined && defaultItem?.qty !== null ? String(defaultItem.qty) : '',
    unit: String(defaultItem?.unit ?? 'Nos') || 'Nos',
    makeModel: '',
    unitPrice: '',
    totalExcl: '',
    totalVat: '',
    totalIncl: '',
    remarks: ''
  };
}

export function computeItItemFinancials(itemVal?: Partial<ItBidderItem> | null): ItComputedFinancials {
  const iv: any = itemVal || {};
  const qtyRaw = iv.qty !== undefined && iv.qty !== null ? String(iv.qty).trim() : '';
  const unitPriceRaw = iv.unitPrice ?? iv.unitPriceWithoutVat ?? '';
  const rawTotalExcl = iv.totalExcl ?? iv.totalPriceWithoutVat ?? '';
  const rawTotalVat = iv.totalVat ?? '';
  const rawTotalIncl = iv.totalIncl ?? iv.totalPriceWithVat ?? '';

  return {
    description: String(iv.description ?? '').trim(),
    qty: qtyRaw,
    unit: String(iv.unit ?? 'Nos').trim() || 'Nos',
    qtyWithUnit: formatItQtyWithUnit(qtyRaw, iv.unit ?? 'Nos'),
    makeModel: String(iv.makeModel ?? '').trim(),
    unitPrice: formatItMoney(unitPriceRaw),
    totalExcl: formatItMoney(rawTotalExcl),
    totalVat: formatItMoney(rawTotalVat),
    totalIncl: formatItMoney(rawTotalIncl),
    remarks: String(iv.remarks ?? '').trim()
  };
}

export function resolveItBidderNameAddressLines(bidder: any): {
  companyName: string;
  addressLines: string[];
  combined: string;
} {
  if (!bidder || typeof bidder !== 'object') {
    return { companyName: '', addressLines: [], combined: '' };
  }
  const combinedRaw = String(
    bidder.nameAndAddress || bidder.bidderNameAddress || bidder.nameAddressText || ''
  ).trim();
  const rawName = String(bidder.name || bidder.bidderName || '').trim();
  const rawAddr = String(bidder.address || bidder.bidderAddress || '').trim();

  let combined = '';
  if (combinedRaw) {
    if (combinedRaw.includes('\n')) {
      combined = combinedRaw;
    } else if (rawAddr && !combinedRaw.includes(rawAddr)) {
      combined = `${combinedRaw}\n${rawAddr}`;
    } else {
      combined = combinedRaw;
    }
  } else if (rawName && rawAddr) {
    combined = `${rawName}\n${rawAddr}`;
  } else {
    combined = rawName || rawAddr || '';
  }

  const lines = combined
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    companyName: lines[0] || '',
    addressLines: lines.slice(1),
    combined
  };
}

export function migrateLegacyItBidder<T extends Record<string, any>>(
  bidder: T,
  defaultItem?: { description?: string; qty?: string; unit?: string } | null,
  idxSeed = 0
): T & { items: ItBidderItem[]; remarks: string } {
  const baseDefault =
    defaultItem && typeof defaultItem === 'object'
      ? defaultItem
      : { description: '', qty: '', unit: 'Nos' };
  const safeBidder: any = bidder && typeof bidder === 'object' ? bidder : {};
  const v = safeBidder.values && typeof safeBidder.values === 'object' ? safeBidder.values : {};

  if (Array.isArray(safeBidder.items) && safeBidder.items.length > 0) {
    const bidderFlatRemark = String(safeBidder.remarks ?? safeBidder.remaks ?? v.remarks ?? '');
    const normalizedItems: ItBidderItem[] = safeBidder.items
      .slice(0, IT_MAX_ITEMS_PER_BIDDER)
      .map((it: any, iIdx: number) => {
        const itemRemark =
          it?.remarks !== undefined && it?.remarks !== null && String(it.remarks) !== ''
            ? String(it.remarks)
            : iIdx === 0
              ? bidderFlatRemark
              : '';
        return {
          id: String(it?.id || createItItemId(`${idxSeed}_${iIdx}`)),
          description: String(it?.description ?? ''),
          qty: it?.qty !== undefined && it?.qty !== null ? String(it.qty) : '',
          unit: it?.unit !== undefined && it?.unit !== null ? String(it.unit) : 'Nos',
          makeModel: String(it?.makeModel ?? ''),
          unitPrice: String(it?.unitPrice ?? it?.unitPriceWithoutVat ?? ''),
          totalExcl: String(it?.totalExcl ?? it?.totalPriceWithoutVat ?? ''),
          totalVat: String(it?.totalVat ?? ''),
          totalIncl: String(it?.totalIncl ?? it?.totalPriceWithVat ?? ''),
          remarks: itemRemark,
          ...(it?.customValues && typeof it.customValues === 'object'
            ? { customValues: { ...it.customValues } }
            : {})
        };
      });
    return {
      ...safeBidder,
      remarks: String(normalizedItems[0]?.remarks ?? bidderFlatRemark),
      items: normalizedItems
    };
  }

  const flatDesc = String(safeBidder.itemDescription ?? safeBidder.description ?? v.itemDescription ?? '').trim();
  const flatQty = String(safeBidder.qty ?? v.qty ?? '').trim();
  const flatUnit = String(safeBidder.unit ?? v.unit ?? '').trim();
  const flatMake = String(safeBidder.makeModel ?? v.makeModel ?? '').trim();
  const flatUnitPrice = String(
    safeBidder.unitPriceWithoutVat ?? safeBidder.unitPrice ?? v.unitPriceWithoutVat ?? ''
  ).trim();
  const flatTotalExcl = String(
    safeBidder.totalPriceWithoutVat ?? safeBidder.totalExcl ?? v.totalPriceWithoutVat ?? ''
  ).trim();
  const flatTotalVat = String(safeBidder.totalVat ?? v.totalVat ?? '').trim();
  const flatTotalIncl = String(
    safeBidder.totalPriceWithVat ?? safeBidder.totalIncl ?? v.totalPriceWithVat ?? ''
  ).trim();
  const flatRemarks = String(safeBidder.remarks ?? safeBidder.remaks ?? v.remarks ?? '').trim();

  const firstItem: ItBidderItem = {
    id: createItItemId(`${idxSeed}_0`),
    description: flatDesc || String(baseDefault.description || ''),
    qty: flatQty || String(baseDefault.qty || ''),
    unit: flatUnit || String(baseDefault.unit || 'Nos') || 'Nos',
    makeModel: flatMake,
    unitPrice: flatUnitPrice,
    totalExcl: flatTotalExcl,
    totalVat: flatTotalVat,
    totalIncl: flatTotalIncl,
    remarks: flatRemarks
  };

  return {
    ...safeBidder,
    remarks: flatRemarks,
    items: [firstItem]
  };
}

export interface ItItemValidationError {
  bidderIndex: number;
  itemIndex: number;
  field: string;
  message: string;
}

export function validateItBidderItems(bidders: any[]): {
  firstError: string | null;
  errorsByKey: Record<string, string>;
} {
  const errorsByKey: Record<string, string> = {};
  let firstError: string | null = null;
  if (!Array.isArray(bidders)) return { firstError, errorsByKey };

  const setErr = (bIdx: number, rIdx: number, field: string, msg: string) => {
    const key = `${bIdx}-${rIdx}-${field}`;
    errorsByKey[key] = msg;
    if (!firstError) {
      firstError = `Bidder #${bIdx + 1}, Item #${rIdx + 1}: ${msg}`;
    }
  };

  for (let bIdx = 0; bIdx < bidders.length; bIdx++) {
    const items: ItBidderItem[] = Array.isArray(bidders[bIdx]?.items) ? bidders[bIdx].items : [];
    for (let rIdx = 0; rIdx < items.length; rIdx++) {
      const it = items[rIdx] || ({} as ItBidderItem);
      const desc = String(it.description || '').trim();
      const qtyStr = String(it.qty ?? '').trim();
      const unitPriceStr = String(it.unitPrice ?? '').trim();
      const totalExclStr = String(it.totalExcl ?? '').trim();
      const totalVatStr = String(it.totalVat ?? '').trim();
      const totalInclStr = String(it.totalIncl ?? '').trim();

      const hasOtherValue = Boolean(
        String(it.makeModel || '').trim() ||
          unitPriceStr ||
          totalExclStr ||
          totalVatStr ||
          totalInclStr
      );

      if (hasOtherValue && !desc) {
        setErr(bIdx, rIdx, 'description', 'Description of Items is required when item details are entered.');
      }
      if (qtyStr) {
        const qn = parseItNumeric(qtyStr);
        if (qn === null || qn < 0) {
          setErr(bIdx, rIdx, 'qty', 'Qty must be a valid non-negative number.');
        }
      }
      if (unitPriceStr) {
        const upn = parseItNumeric(unitPriceStr);
        if (upn === null || upn < 0) {
          setErr(bIdx, rIdx, 'unitPrice', 'Unit Price must be a valid non-negative number.');
        }
      }
      if (totalExclStr) {
        const ten = parseItNumeric(totalExclStr);
        if (ten === null || ten < 0) {
          setErr(bIdx, rIdx, 'totalExcl', 'Total Price without VAT must be a valid non-negative number.');
        }
      }
      if (totalVatStr) {
        const tvn = parseItNumeric(totalVatStr);
        if (tvn === null || tvn < 0) {
          setErr(bIdx, rIdx, 'totalVat', 'Total VAT must be a valid non-negative number.');
        }
      }
      if (totalInclStr) {
        const tin = parseItNumeric(totalInclStr);
        if (tin === null || tin < 0) {
          setErr(bIdx, rIdx, 'totalIncl', 'Total Price with VAT must be a valid non-negative number.');
        }
      }
    }
  }

  return { firstError, errorsByKey };
}

export interface BuiltItItemRow {
  bidderIndex: number;
  itemIndex: number;
  isFirstOfBlock: boolean;
  isLastOfBlock: boolean;
  blockSize: number;
  bidder: any;
  item: ItBidderItem;
  financials: ItComputedFinancials;
  showDefaultCols: boolean;
  cells: Record<string, string>;
}

export function buildItemRows(
  bidders: any[] = [],
  opts: {
    defaultItem?: { description?: string; qty?: string; unit?: string };
    padItem?: { description?: string; qty?: string; unit?: string };
    padToMinRows?: number;
  } = {}
): BuiltItItemRow[] {
  const defaultItem =
    opts.defaultItem && typeof opts.defaultItem === 'object'
      ? opts.defaultItem
      : { description: '', qty: '', unit: 'Nos' };
  const padItem =
    opts.padItem && typeof opts.padItem === 'object'
      ? opts.padItem
      : { description: '', qty: '', unit: 'Nos' };
  const padToMinRows = Number(opts.padToMinRows || 0);
  const rawList = Array.isArray(bidders) ? bidders : [];

  const migratedBlocks = rawList.map((b, idx) => migrateLegacyItBidder(b, defaultItem, idx));
  const allSingle = migratedBlocks.every((blk) => !Array.isArray(blk.items) || blk.items.length <= 1);
  const displayBlocks =
    padToMinRows > 0 && (migratedBlocks.length === 0 || (migratedBlocks.length < padToMinRows && allSingle))
      ? Array.from({ length: Math.max(padToMinRows, migratedBlocks.length) }).map(
          (_, idx) => migratedBlocks[idx] || migrateLegacyItBidder({}, padItem, idx)
        )
      : migratedBlocks;

  const hasBidderLevelData = (b: any): boolean => {
    if (!b || typeof b !== 'object') return false;
    const { combined } = resolveItBidderNameAddressLines(b);
    if (combined) return true;
    if (String(b.remarks ?? b.remaks ?? b.values?.remarks ?? '').trim()) return true;
    const checkKeys = [
      'makeModel',
      'unitPriceWithoutVat',
      'unitPrice',
      'totalPriceWithoutVat',
      'totalExcl',
      'totalVat',
      'totalPriceWithVat',
      'totalIncl',
      'itemDescription'
    ];
    return checkKeys.some((k) => Boolean(String(b[k] ?? b.values?.[k] ?? '').trim()));
  };

  const rows: BuiltItItemRow[] = [];
  displayBlocks.forEach((bData, bIdx) => {
    const rawItems: ItBidderItem[] =
      Array.isArray(bData.items) && bData.items.length > 0
        ? bData.items.slice(0, IT_MAX_ITEMS_PER_BIDDER)
        : [migrateLegacyItBidder({}, defaultItem, bIdx).items[0]];
    const blockSize = Math.max(1, rawItems.length);
    const { combined: nameAddr } = resolveItBidderNameAddressLines(bData);
    const remarks = String(bData?.remarks ?? bData?.remaks ?? bData?.values?.remarks ?? '').trim();
    const hasFlatOrNamedData = hasBidderLevelData(bData);
    const hasMultiOrCustomItems =
      blockSize > 1 ||
      rawItems.some((it) => {
        const fin = computeItItemFinancials(it);
        return Boolean(
          fin.makeModel ||
            fin.unitPrice ||
            fin.totalExcl ||
            fin.totalVat ||
            fin.totalIncl ||
            (fin.description && fin.description !== String(defaultItem.description || '').trim())
        );
      });
    const showDefaultCols = hasFlatOrNamedData || hasMultiOrCustomItems;

    rawItems.forEach((rawIt, rIdx) => {
      const fin = computeItItemFinancials(rawIt);
      const isCustomDesc =
        Boolean(fin.description) && fin.description !== String(defaultItem.description || '').trim();
      const showDesc = showDefaultCols || isCustomDesc;
      const itemRemarks =
        rawIt?.remarks !== undefined && rawIt?.remarks !== null
          ? String(rawIt.remarks).trim()
          : rIdx === 0
            ? remarks
            : '';
      const cells: Record<string, string> = {
        bidder_name_address: nameAddr,
        description: showDesc ? fin.description : '',
        qty: showDesc ? fin.qtyWithUnit : '',
        make_model: fin.makeModel,
        unit_price_no_vat: fin.unitPrice,
        total_price_no_vat: fin.totalExcl,
        total_vat: fin.totalVat,
        total_price_with_vat: fin.totalIncl,
        remarks: itemRemarks
      };
      if (rawIt?.customValues && typeof rawIt.customValues === 'object') {
        for (const [ck, cv] of Object.entries(rawIt.customValues)) {
          cells[ck] = String(cv ?? '');
        }
      }
      if (bData?.customValues && typeof bData.customValues === 'object') {
        for (const [ck, cv] of Object.entries(bData.customValues)) {
          if (cells[ck] === undefined || cells[ck] === '') {
            cells[ck] = String(cv ?? '');
          }
        }
      }
      rows.push({
        bidderIndex: bIdx,
        itemIndex: rIdx,
        isFirstOfBlock: rIdx === 0,
        isLastOfBlock: rIdx === blockSize - 1,
        blockSize,
        bidder: bData,
        item: rawIt,
        financials: fin,
        showDefaultCols: showDesc,
        cells
      });
    });
  });

  return rows;
}

