
const SINGLE_TOTAL_BILL_ID = 'single_total_01';

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function intToWords(n) {
  if (n === 0) return 'Zero';

  const parts = [];
  const billions = Math.floor(n / 1000000000);
  const millions = Math.floor((n % 1000000000) / 1000000);
  const thousands = Math.floor((n % 1000000) / 1000);
  const rem = n % 1000;

  const threeDigits = (num) => {
    const h = Math.floor(num / 100);
    const t = num % 100;
    const res = [];

    if (h > 0) res.push(`${ONES[h]} Hundred`);

    if (t > 0) {
      if (t < 20) res.push(ONES[t]);
      else res.push(TENS[Math.floor(t / 10)] + (t % 10 ? ` ${ONES[t % 10]}` : ''));
    }

    return res.join(' ');
  };

  if (billions > 0) parts.push(`${threeDigits(billions)} Billion`);
  if (millions > 0) parts.push(`${threeDigits(millions)} Million`);
  if (thousands > 0) parts.push(`${threeDigits(thousands)} Thousand`);
  if (rem > 0) parts.push(threeDigits(rem));

  return parts.join(' ');
}

function numberToSriLankaRupeesWords(amount) {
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

const parseNum = (v) => {
  if (v === null || v === undefined) return null;

  const s = String(v).replace(/,/g, '').trim();
  if (!s) return null;

  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const fmtNum = (n) => {
  const rounded = Math.round(n * 100) / 100;

  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

// Recognizes normal bill rows and the special single-total row.
function isCivilBillRow(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.id === SINGLE_TOTAL_BILL_ID) return true;
  if (item.rowType === undefined) return true;

  return item.rowType === 'bill' && !item.spansLeft;
}

function calcCivilBoqTotals(bidder, billItems, settings) {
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

  // Include the combined single-total row in the bill calculation.
  const itemsArr = Array.isArray(billItems) ? billItems : [];
  const billOnly = itemsArr.filter(isCivilBillRow);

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

  const hasContingenciesRow = itemsArr.some(
    (it) =>
      it &&
      (it.id === 'c2_cont' ||
        it.id === 'add_contingencies_10' ||
        /contingenc/i.test(String(it.description || '')))
  );
  const rawProv = bidder.civilProvisionalSum;
  const hasExplicitProv = rawProv !== undefined && rawProv !== null && String(rawProv).trim() !== '';
  const provSum =
    settings?.showProvisional === false
      ? 0
      : hasExplicitProv
      ? parseNum(rawProv) ?? 0
      : hasContingenciesRow
      ? Math.round(subTotal02 * 0.1 * 100) / 100
      : 0;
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

function stripPlainText(val) {
  return String(val ?? '')
      .replace(/<[^>]*>/g, '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .trim();
}

function estimateCivilRowUnits(item) {
  if (!item) return 1;

  const desc = String(item.description || '');

  const isWords =
      item.rowType === 'in_words' ||
      item.id === 'c1_words' ||
      item.id === 'in_words' ||
      desc.toLowerCase().includes('in words');

  if (item.tall || isWords) return 1.7;

  const charsPerLine = item.spansLeft ? 64 : 42;
  const wrappedLines = Math.max(1, Math.ceil(desc.length / charsPerLine));

  return wrappedLines > 1 ? 1 + (wrappedLines - 1) * 0.55 : 1;
}

/**
 * Splits Civil BOQ rows into vertical pages.
 * Shrinks rows down to min height on 1 page first; once exceeding 1 page,
 * flows bill rows across pages with repeated table headers and keeps
 * totals + Bid Bond + Duplicate + Remarks + BOC Committee together on the final slice.
 */
function paginateCivilBoqSlices(billItems, opts = {}) {
  const showBidBond = opts.showBidBond !== false;
  const showDuplicate = opts.showDuplicate !== false;
  const showRemarks = opts.showRemarks !== false;
  const remarksTall = Boolean(opts.remarksTall);
  const maxUnitsWithFooter = opts.maxUnitsWithFooter || 28;
  const maxUnitsCont = opts.maxUnitsCont || 36;

  const list = Array.isArray(billItems) ? billItems.filter(Boolean) : [];

  const bills = list.filter((it) => isCivilBillRow(it));
  const summaries = list.filter((it) => !isCivilBillRow(it));

  const summaryUnits = summaries.reduce(
      (sum, it) => sum + estimateCivilRowUnits(it),
      0
  );

  const tailBlockUnits =
      summaryUnits +
      (showBidBond ? 3 : 0) +
      (showDuplicate ? 1 : 0) +
      (showRemarks ? (remarksTall ? 2.2 : 1) : 0);

  const billUnitsList = bills.map((b) => estimateCivilRowUnits(b));
  const totalBillUnits = billUnitsList.reduce((s, u) => s + u, 0);

  if (totalBillUnits + tailBlockUnits <= maxUnitsWithFooter) {
    return [
      {
        bills,
        summaries,
        includeTail: true,
        includeCommittee: true,
        bodyUnits: totalBillUnits + tailBlockUnits
      }
    ];
  }

  const slices = [];
  let cursor = 0;

  while (cursor < bills.length) {
    let remUnits = 0;

    for (let i = cursor; i < bills.length; i += 1) {
      remUnits += billUnitsList[i];
    }

    if (remUnits + tailBlockUnits <= maxUnitsWithFooter) {
      slices.push({
        bills: bills.slice(cursor),
        summaries,
        includeTail: true,
        includeCommittee: true,
        bodyUnits: remUnits + tailBlockUnits
      });

      cursor = bills.length;
      break;
    }

    // Fill current continuation page without exceeding maxUnitsCont,
    // keeping a few bills with the final Totals/Bid Bond block when possible.
    const finalBillBudget = Math.max(2, maxUnitsWithFooter - tailBlockUnits);

    const desiredPageCap =
        remUnits > maxUnitsCont && remUnits - maxUnitsCont < 2
            ? Math.max(1, remUnits - 3)
            : remUnits <= maxUnitsCont
                ? Math.max(
                    1,
                    remUnits -
                    Math.min(
                        remUnits - 1,
                        Math.max(3, Math.floor(finalBillBudget * 0.6))
                    )
                )
                : maxUnitsCont;

    let pageUnits = 0;
    let end = cursor;

    while (
        end < bills.length &&
        pageUnits + billUnitsList[end] <= Math.min(maxUnitsCont, desiredPageCap)
        ) {
      pageUnits += billUnitsList[end];
      end += 1;
    }

    if (end === cursor) {
      pageUnits += billUnitsList[end];
      end += 1;
    }

    // If all bills consumed now, check if tail still needs its own page.
    slices.push({
      bills: bills.slice(cursor, end),
      summaries: [],
      includeTail: false,
      includeCommittee: false,
      bodyUnits: pageUnits
    });

    cursor = end;
  }

  if (slices.length === 0 || !slices[slices.length - 1].includeTail) {
    slices.push({
      bills: [],
      summaries,
      includeTail: true,
      includeCommittee: true,
      bodyUnits: tailBlockUnits
    });
  }

  return slices;
}

function validateAndNormalizeCivilItems({
                                          civilBillItems,
                                          billItems,
                                          defaultItems = []
                                        }) {
  const defaultSummary = (Array.isArray(defaultItems) ? defaultItems : [])
      .filter((it) => !isCivilBillRow(it));

  const defaultBills = (Array.isArray(defaultItems) ? defaultItems : [])
      .filter((it) => isCivilBillRow(it));

  const sourceList =
      Array.isArray(civilBillItems) && civilBillItems.length > 0
          ? civilBillItems
          : Array.isArray(billItems) && billItems.length > 0
              ? [...billItems, ...defaultSummary]
              : null;

  if (!sourceList) {
    return {
      fullItems: [...defaultBills, ...defaultSummary],
      plainBillItems: defaultBills.map((b) => ({
        id: b.id,
        billNo: b.billNo || '',
        description: b.description || ''
      })),
      error: null
    };
  }

  const rawBills = sourceList.filter((it) => isCivilBillRow(it));
  const rawSummaries = sourceList.filter((it) => !isCivilBillRow(it));

  if (rawBills.length > 50) {
    return { error: 'Maximum 50 bill items allowed.' };
  }

  const cleanBills = [];

  for (let i = 0; i < rawBills.length; i += 1) {
    const row = rawBills[i] || {};

    const cleanBillNo = stripPlainText(row.billNo);
    const cleanDesc = stripPlainText(row.description);
    const suffix = cleanBillNo.replace(/^Bill No\.?\s*/i, '').trim();

    if (suffix.length > 10 || cleanBillNo.length > 20) {
      return {
        error: `Bill item #${i + 1}: Bill No. cannot exceed 10 characters.`
      };
    }

    if (cleanDesc.length > 200) {
      return {
        error: `Bill item #${i + 1}: Description cannot exceed 200 characters.`
      };
    }

    const id = stripPlainText(row.id) || `bill_${i + 1}`;

    const entry = {
      id,
      billNo: cleanBillNo,
      description: cleanDesc,
      bold: Boolean(row.bold),
      spansLeft: id === SINGLE_TOTAL_BILL_ID,
      rowType: 'bill'
    };

    if (row.amounts && typeof row.amounts === 'object') {
      entry.amounts = row.amounts;
    }

    cleanBills.push(entry);
  }

  const finalSummaries = rawSummaries.length > 0
      ? rawSummaries
      : defaultSummary;

  const fullItems = [...cleanBills, ...finalSummaries];

  const plainBillItems = cleanBills.map((b) => ({
    id: b.id,
    billNo: b.billNo,
    description: b.description,
    ...(b.amounts ? { amounts: b.amounts } : {})
  }));

  return { fullItems, plainBillItems, error: null };
}

module.exports = {
  calcCivilBoqTotals,
  numberToSriLankaRupeesWords,
  stripPlainText,
  isCivilBillRow,
  paginateCivilBoqSlices,
  validateAndNormalizeCivilItems
};
