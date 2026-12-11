export type OpeningDateTimeOrder = 'date-time' | 'time-date';

export const OPENING_HEADER_CONFIG = {
  dateTimeOrder: 'date-time' as OpeningDateTimeOrder,
  dateTimeGapMm: 7
} as const;

export const SHEET_LAYOUT = {
  PAGE_W_MM: 297,
  PAGE_H_MM: 210,
  MARGIN_TB_MM: 8,
  MARGIN_LR_MM: 10,
  PRINTABLE_W_MM: 277,
  PRINTABLE_H_MM: 194,
  FONT_FAMILY: '"Times New Roman", Times, serif',
  TITLE_PT: 12,
  DETAIL_PT: 8.5,
  TABLE_PT: 8,
  HEADER_PT: 8,
  MIN_BLOCK_H_MM: 20,
  MAX_BLOCK_H_MM: 45,
  BIDDER_ROW_COUNT: 3,
  DATE_TIME_ORDER: OPENING_HEADER_CONFIG.dateTimeOrder,
  DATE_TIME_GAP_MM: OPENING_HEADER_CONFIG.dateTimeGapMm
} as const;

export function computeBidderBlockHeightMm(blockCount: number): number {
  const count = Math.max(1, blockCount);
  // Available height = 194mm - title/details (~22mm) - table header (~16mm) - footer (~28mm) - gaps (~8mm) = ~120mm
  const availableForBlocks = 120;
  const raw = availableForBlocks / count;
  return Math.min(SHEET_LAYOUT.MAX_BLOCK_H_MM, Math.max(SHEET_LAYOUT.MIN_BLOCK_H_MM, raw));
}

export const MM_TO_PX = 96 / 25.4;
export const MIN_FIT_SCALE = 0.65;

export interface TemplateRowBounds {
  minMm: number;
  maxMm: number;
  defaultRowsPerPage: number;
  isBlockTemplate?: boolean;
}

export const TEMPLATE_ROW_BOUNDS: Record<string, TemplateRowBounds> = {
  it_related_items: { minMm: 14, maxMm: 30, defaultRowsPerPage: 5 },
  security_services: { minMm: 16, maxMm: 45, defaultRowsPerPage: 3, isBlockTemplate: true },
  circuit_breakers: { minMm: 14, maxMm: 34, defaultRowsPerPage: 4 },
  material_1: { minMm: 14, maxMm: 34, defaultRowsPerPage: 3 },
  material_2: { minMm: 14, maxMm: 34, defaultRowsPerPage: 3 },
  materials_supply: { minMm: 14, maxMm: 34, defaultRowsPerPage: 3 },
  bolts_nuts: { minMm: 10, maxMm: 28, defaultRowsPerPage: 3 },
  poles_supply: { minMm: 14, maxMm: 34, defaultRowsPerPage: 4 },
  vehicle_hiring: { minMm: 14, maxMm: 34, defaultRowsPerPage: 4 },
  janitorial_services: { minMm: 16, maxMm: 48, defaultRowsPerPage: 2, isBlockTemplate: true },
  lot_wise_bids: { minMm: 14, maxMm: 44, defaultRowsPerPage: 2, isBlockTemplate: true },
  building_rental: { minMm: 14, maxMm: 36, defaultRowsPerPage: 5 },
  default: { minMm: 14, maxMm: 34, defaultRowsPerPage: 4 }
};

export function getTemplateRowBounds(sheetType: string): TemplateRowBounds {
  return TEMPLATE_ROW_BOUNDS[sheetType] || TEMPLATE_ROW_BOUNDS.default;
}

export function computeMeasuredRowHeightPx({
  printableHeightPx,
  headerH,
  tableHeadH,
  footerH,
  gapPx,
  rowCount,
  minPx,
  maxPx
}: {
  printableHeightPx: number;
  headerH: number;
  tableHeadH: number;
  footerH: number;
  gapPx: number;
  rowCount: number;
  minPx: number;
  maxPx: number;
}): number {
  const availableForRows = printableHeightPx - headerH - tableHeadH - footerH - gapPx;
  const raw = availableForRows / Math.max(1, rowCount);
  return Math.max(minPx, Math.min(maxPx, raw));
}
