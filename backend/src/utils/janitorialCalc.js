const parseNum = (v) => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/,/g, '').trim();
  if (!s || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const formatWithCommas = (n) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
};

const DEFAULT_JANITORIAL_LOCATIONS = [
  { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
  { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
  { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
  { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
  { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
  { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
];

function calcLocationTotal(loc) {
  if (!loc || typeof loc !== 'object') return '';
  if (loc.isManualTotal) {
    const manual = parseNum(loc.totalPricePerMonth);
    return manual !== null ? String(Math.round(manual * 100) / 100) : '';
  }
  const rateWith = parseNum(loc.rateWithCommission);
  const rateWithout = parseNum(loc.rateWithoutCommission);
  const rate = rateWith !== null ? rateWith : rateWithout;
  if (rate === null) return '';

  const jan = parseNum(loc.janitors) ?? 0;
  const sup = parseNum(loc.supervisors) ?? 0;
  const days = parseNum(loc.daysPerMonth) ?? 0;
  if (jan + sup === 0 || days === 0) return '';

  return String(Math.round((jan + sup) * rate * days * 100) / 100);
}

function getBidderJanitorialLocations(bidder, fallbackRows) {
  const baseRows = Array.isArray(fallbackRows) && fallbackRows.length > 0 ? fallbackRows : DEFAULT_JANITORIAL_LOCATIONS;

  if (bidder && Array.isArray(bidder.locations) && bidder.locations.length > 0) {
    return bidder.locations.map((loc) => {
      const row = {
        locationName: String(loc.locationName ?? loc.name ?? ''),
        janitors: String(loc.janitors ?? ''),
        supervisors: String(loc.supervisors ?? ''),
        rateWithCommission: String(loc.rateWithCommission ?? ''),
        rateWithoutCommission: String(loc.rateWithoutCommission ?? ''),
        daysPerMonth: String(loc.daysPerMonth ?? '26'),
        totalPricePerMonth: String(loc.totalPricePerMonth ?? ''),
        isManualTotal: Boolean(loc.isManualTotal)
      };
      row.totalPricePerMonth = calcLocationTotal(row);
      return row;
    });
  }

  const vals = bidder?.values && typeof bidder.values === 'object' ? bidder.values : {};
  const legacyRateWith = String(vals.rateWithComm ?? bidder?.rateWithComm ?? '');
  const legacyRateWithout = String(vals.rateWithoutComm ?? bidder?.rateWithoutComm ?? '');
  const legacyTotal = String(vals.pricePerMonthExclVat ?? bidder?.pricePerMonthExclVat ?? '');

  return baseRows.map((l, idx) => {
    const row = {
      locationName: String(l.name ?? ''),
      janitors: String(l.janitors ?? ''),
      supervisors: String(l.supervisors ?? ''),
      rateWithCommission: idx === 0 ? legacyRateWith : '',
      rateWithoutCommission: idx === 0 ? legacyRateWithout : '',
      daysPerMonth: String(l.daysPerMonth ?? '26'),
      totalPricePerMonth: idx === 0 ? legacyTotal : '',
      isManualTotal: Boolean(idx === 0 && legacyTotal && !legacyRateWith && !legacyRateWithout)
    };
    if (!row.isManualTotal && (row.rateWithCommission || row.rateWithoutCommission)) {
      row.totalPricePerMonth = calcLocationTotal(row);
    }
    return row;
  });
}

function calcJanitorialTotals(bidder) {
  const row = bidder && typeof bidder === 'object' ? bidder : {};
  const vals = row.values && typeof row.values === 'object' ? row.values : {};

  let d = null;
  if (Array.isArray(row.locations) && row.locations.length > 0) {
    const locNums = row.locations
      .map((l) => parseNum(calcLocationTotal(l)))
      .filter((n) => n !== null);
    if (locNums.length > 0) {
      d = Math.round(locNums.reduce((a, b) => a + b, 0) * 100) / 100;
    }
  } else {
    d = parseNum(vals.pricePerMonthExclVat ?? row.pricePerMonthExclVat);
  }

  const e = parseNum(vals.materialsPricePerMonth ?? row.materialsPricePerMonth);
  const g = parseNum(vals.vatPerMonth ?? row.vatPerMonth);
  const legacyYear = parseNum(
    vals.totalPricePerYearWithVat ?? vals.totalPerYearWithVat ?? row.totalPricePerYearWithVat ?? row.totalPerYearWithVat
  );

  if (d === null && e === null && g === null) {
    return {
      d: '',
      e: '',
      f: '',
      g: '',
      totalPerYear: formatWithCommas(legacyYear)
    };
  }

  if (e === null && g === null && d !== null && !(Array.isArray(row.locations) && row.locations.length > 0)) {
    return {
      d: formatWithCommas(d),
      e: '',
      f: '',
      g: '',
      totalPerYear: formatWithCommas(legacyYear)
    };
  }

  const fVal = Math.round(((d ?? 0) + (e ?? 0)) * 100) / 100;
  const iVal = Math.round((fVal + (g ?? 0)) * 12 * 100) / 100;

  return {
    d: formatWithCommas(d),
    e: formatWithCommas(e),
    f: formatWithCommas(fVal),
    g: formatWithCommas(g),
    totalPerYear: formatWithCommas(iVal)
  };
}

module.exports = {
  calcLocationTotal,
  getBidderJanitorialLocations,
  calcJanitorialTotals
};
