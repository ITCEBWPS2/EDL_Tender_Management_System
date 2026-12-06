/**
 * Shared Bid-Calling Paragraph variants and renderer (Frontend).
 */

export type BidCallingVariant = 'emailed' | 'paper';

export const BID_CALLING_VARIANTS: Record<
  BidCallingVariant,
  { key: BidCallingVariant; label: string; template: string }
> = {
  emailed: {
    key: 'emailed',
    label: 'Letters emailed to vendors',
    template:
      'Please note that the letters of bid calling to venders had been emailed on {emailedDate}. The bid will be closed at {closingTime} on {closingDay} {bidClosingDate}.'
  },
  paper: {
    key: 'paper',
    label: 'Paper notice published',
    template:
      'Paper notice published on {paperNoticeDate} and the bids will be closed at {closingTime} on {closingDay} {bidClosingDate}.'
  }
};

export function getBidCallingTemplate(variant?: BidCallingVariant | string): string {
  return variant === 'emailed'
    ? BID_CALLING_VARIANTS.emailed.template
    : BID_CALLING_VARIANTS.paper.template;
}

export function formatClosingTimeForVariant(closingTime?: string, variant?: BidCallingVariant | string): string {
  const raw = closingTime ? String(closingTime).trim() : '';
  if (!raw) {
    return variant === 'emailed' ? '10.00 am' : '10.00 a.m.';
  }
  if (variant === 'emailed' && /^10\.00\s*a\.m\.$/i.test(raw)) {
    return '10.00 am';
  }
  return raw;
}

export function renderBidParagraph(
  variant: BidCallingVariant | string | undefined,
  values: {
    text?: string;
    emailedDateFormatted?: string;
    paperNoticeDateFormatted?: string;
    bidClosingDateFormatted?: string;
    closingWeekday?: string;
    closingTime?: string;
  }
): string {
  const activeVariant: BidCallingVariant = variant === 'emailed' ? 'emailed' : 'paper';
  const template = values.text ?? getBidCallingTemplate(activeVariant);
  const emailedDate = values.emailedDateFormatted || '';
  const paperNoticeDate = values.paperNoticeDateFormatted || '';
  const bidClosingDate = values.bidClosingDateFormatted || '';
  const closingDay = values.closingWeekday || '';
  const closingTime = formatClosingTimeForVariant(values.closingTime, activeVariant);

  const res = template
    .replace(/\{emailedDate\}/g, emailedDate)
    .replace(/\{paperNoticeDate\}/g, paperNoticeDate)
    .replace(/\{bidClosingDate\}/g, bidClosingDate)
    .replace(/\{closingDay\}/g, closingDay)
    .replace(/\{closingTime\}/g, closingTime)
    .replace(/\s+\./g, '.')
    .replace(/[ \t]{2,}/g, ' ');

  return res.trim();
}
