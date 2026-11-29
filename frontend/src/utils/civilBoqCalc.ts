const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function intToWords(n: number): string {
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const billions = Math.floor(n / 1_000_000_000);
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rem = n % 1_000;

  const threeDigits = (num: number): string => {
    const h = Math.floor(num / 100);
    const t = num % 100;
    const res: string[] = [];
    if (h > 0) res.push(`${ONES[h]} Hundred`);
    if (t > 0) {
      if (t < 20) res.push(ONES[t]);
      else {
        res.push(TENS[Math.floor(t / 10)] + (t % 10 ? ` ${ONES[t % 10]}` : ''));
      }
    }
    return res.join(' ');
  };

  if (billions > 0) parts.push(`${threeDigits(billions)} Billion`);
  if (millions > 0) parts.push(`${threeDigits(millions)} Million`);
  if (thousands > 0) parts.push(`${threeDigits(thousands)} Thousand`);
  if (rem > 0) parts.push(threeDigits(rem));
  return parts.join(' ');
}

export function numberToSriLankaRupeesWords(amount: number): string {
  if (!Number.isFinite(amount)) return '';
  const abs = Math.abs(Math.round(amount * 100) / 100);
  const rupees = Math.floor(abs);
  const cents = Math.round((abs - rupees) * 100);
  const prefix = amount < 0 ? 'Minus ' : '';
  const rupeeText = `Rupees ${prefix}${intToWords(rupees)}`;
  if (cents > 0) {
    return `${rupeeText} and Cents ${intToWords(cents)} Only`;
  }
  return `${rupeeText} Only`;
}

const parseNum = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const fmtNum = (n: number): string => {
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export interface CivilBoqTotals {
  hasAnyAmount: boolean;
  subTotal01: string;
  discountAmount: string;
  subTotal02: string;
  provisionalSum: string;
  subTotal03: string;
  totalInclNbtExclVat: string;
  vatAmount: string;
  totalInclVat: string;
  inWords: string;
}

export function calcCivilBoqTotals(
  bidder: any,
  billItems: Array<{ id: string; rowType?: string; spansLeft?: boolean }>,
  settings?: { vatPct?: number | string }
): CivilBoqTotals {
  if (!bidder || typeof bidder !== 'object') {
    return {
      hasAnyAmount: false,
      subTotal01: '',
      discountAmount: '',
      subTotal02: '',
      provisionalSum: '',
      subTotal03: '',
      totalInclNbtExclVat: '',
      vatAmount: '',
      totalInclVat: '',
      inWords: ''
    };
  }

  const billOnly = (Array.isArray(billItems) ? billItems : []).filter(
    (item) => item && item.rowType === 'bill' && !item.spansLeft
  );

  let hasAny = false;
  let sumBills = 0;
  for (const item of billOnly) {
    const raw = bidder?.amounts?.[item.id] ?? bidder?.values?.[item.id];
    const n = parseNum(raw);
    if (n !== null) {
      hasAny = true;
      sumBills += n;
    }
  }

  if (!hasAny) {
    return {
      hasAnyAmount: false,
      subTotal01: '',
      discountAmount: '',
      subTotal02: '',
      provisionalSum: '',
      subTotal03: '',
      totalInclNbtExclVat: '',
      vatAmount: '',
      totalInclVat: '',
      inWords: bidder.civilInWordsManual ? String(bidder.civilInWords || '') : ''
    };
  }

  const subTotal01 = Math.round(sumBills * 100) / 100;
  const discPct = parseNum(bidder.civilDiscountPct) ?? 0;
  const discountAmount = Math.round(subTotal01 * (discPct / 100) * 100) / 100;
  const subTotal02 = Math.round((subTotal01 - discountAmount) * 100) / 100;
  const provSum = parseNum(bidder.civilProvisionalSum) ?? 0;
  const subTotal03 = Math.round((subTotal02 + provSum) * 100) / 100;
  const totalInclNbtExclVat = subTotal03;
  const vatPct = parseNum(settings?.vatPct) ?? 18;
  const vatAmount = Math.round(totalInclNbtExclVat * (vatPct / 100) * 100) / 100;
  const totalInclVat = Math.round((totalInclNbtExclVat + vatAmount) * 100) / 100;

  const autoWords = numberToSriLankaRupeesWords(totalInclNbtExclVat);
  const inWords = bidder.civilInWordsManual ? String(bidder.civilInWords || '') : autoWords;

  return {
    hasAnyAmount: true,
    subTotal01: fmtNum(subTotal01),
    discountAmount: discPct > 0 ? fmtNum(discountAmount) : '',
    subTotal02: fmtNum(subTotal02),
    provisionalSum: provSum > 0 ? fmtNum(provSum) : '',
    subTotal03: fmtNum(subTotal03),
    totalInclNbtExclVat: fmtNum(totalInclNbtExclVat),
    vatAmount: fmtNum(vatAmount),
    totalInclVat: fmtNum(totalInclVat),
    inWords
  };
}
