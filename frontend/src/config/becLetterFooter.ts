export const LETTER_FONT_FAMILY = '"Times New Roman", Times, serif';
export const LETTER_FONT_PT = 11;

export const LETTER_PAGE = {
  widthMm: 210,
  heightMm: 297,
  paddingTopMm: 20,
  paddingBottomMm: 20,
  paddingLeftMm: 22,
  paddingRightMm: 22
} as const;

export const LETTER_SPACING = {
  paragraphAfterPt: 12,
  signatureBeforePt: 36,
  footerRefBeforePt: 12,
  copyToBeforePt: 12,
  memberLineAfterPt: 0,
  lineHeight: 1.15,
  spaceAfterMapPt: {
    none: 0,
    small: 6,
    normal: 12,
    large: 18
  }
} as const;

export type SpaceAfterOption = keyof typeof LETTER_SPACING.spaceAfterMapPt;

export const BEC_LETTER_FOOTER = {
  tel: '(+94 11) 2880600',
  fax: '(+94 11) 2880694',
  email: 'director.wps2@edl.lk',
  borderColor: '#7A1F2B'
} as const;
