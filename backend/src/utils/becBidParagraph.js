/**
 * Shared Bid-Calling Paragraph variants and renderer (Backend).
 * Used by BecLetterController, PDF generator, and DOCX generator.
 */

const BID_CALLING_VARIANTS = {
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

function getBidCallingTemplate(variant) {
  return variant === 'emailed'
    ? BID_CALLING_VARIANTS.emailed.template
    : BID_CALLING_VARIANTS.paper.template;
}

function formatClosingTimeForVariant(closingTime, variant) {
  const raw = closingTime ? String(closingTime).trim() : '';
  if (!raw) {
    return variant === 'emailed' ? '10.00 am' : '10.00 a.m.';
  }
  if (variant === 'emailed' && /^10\.00\s*a\.m\.$/i.test(raw)) {
    return '10.00 am';
  }
  return raw;
}

function renderBidParagraph(variant, values = {}) {
  const activeVariant = variant === 'emailed' ? 'emailed' : 'paper';
  const template = values.text || getBidCallingTemplate(activeVariant);
  const emailedDate = values.emailedDateFormatted || '';
  const paperNoticeDate = values.paperNoticeDateFormatted || '';
  const bidClosingDate = values.bidClosingDateFormatted || '';
  const closingDay = values.closingWeekday || '';
  const closingTime = formatClosingTimeForVariant(values.closingTime, activeVariant);

  let res = template
    .replace(/\{emailedDate\}/g, emailedDate)
    .replace(/\{paperNoticeDate\}/g, paperNoticeDate)
    .replace(/\{bidClosingDate\}/g, bidClosingDate)
    .replace(/\{closingDay\}/g, closingDay)
    .replace(/\{closingTime\}/g, closingTime);

  res = res.replace(/\s+\./g, '.').replace(/[ \t]{2,}/g, ' ');
  return res.trim();
}

module.exports = {
  BID_CALLING_VARIANTS,
  getBidCallingTemplate,
  formatClosingTimeForVariant,
  renderBidParagraph
};
