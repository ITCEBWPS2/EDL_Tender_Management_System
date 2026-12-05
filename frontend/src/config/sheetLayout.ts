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
  BIDDER_ROW_COUNT: 3
} as const;

export function computeBidderBlockHeightMm(blockCount: number): number {
  const count = Math.max(1, blockCount);
  // Available height = 194mm - title/details (~22mm) - table header (~16mm) - footer (~28mm) - gaps (~8mm) = ~120mm
  const availableForBlocks = 120;
  const raw = availableForBlocks / count;
  return Math.min(SHEET_LAYOUT.MAX_BLOCK_H_MM, Math.max(SHEET_LAYOUT.MIN_BLOCK_H_MM, raw));
}
