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
  { name: 'Office of Electrical Engineer (Horana)', janitors: '2', supervisors: '' },
  { name: 'Horana Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Ingiriya Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Bulathsinghala Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Moragahahena Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Horana Area', janitors: '', supervisors: '1' }
];

function calcLocationTotal(loc) {
  if (!loc || typeof loc !== 'object') return '';

  const manual = parseNum(loc.totalPricePerMonth);
  if (manual !== null) {
    return formatWithCommas(manual);
  }

  // Legacy fallback if older saved data used daily rates * days
  if (!loc.isManualTotal) {
    const rateWith = parseNum(loc.rateWithCommission);
    const rateWithout = parseNum(loc.rateWithoutCommission);
    const rate = rateWith !== null ? rateWith : rateWithout;
    if (rate !== null) {
      const jan = parseNum(loc.janitors) ?? 0;
      const sup = parseNum(loc.supervisors) ?? 0;
      const days = parseNum(loc.daysPerMonth) ?? 0;
      if (jan + sup > 0 && days > 0) {
        return formatWithCommas((jan + sup) * rate * days);
      }
    }
  }

  return '';
}

function getBidderJanitorialLocations(bidder, fallbackRows) {
  const baseRows = Array.isArray(fallbackRows) && fallbackRows.length > 0
      ? fallbackRows
      : DEFAULT_JANITORIAL_LOCATIONS;

  if (bidder && Array.isArray(bidder.locations) && bidder.locations.length > 0) {
    return bidder.locations.map((loc) => {
      const row = {
        locationName: String(loc.locationName ?? loc.name ?? ''),
        janitors: String(loc.janitors ?? ''),
        supervisors: String(loc.supervisors ?? ''),
        rateWithCommission: String(loc.rateWithCommission ?? ''),
        rateWithoutCommission: String(loc.rateWithoutCommission ?? ''),
        daysPerMonth: String(loc.daysPerMonth ?? ''),
        totalPricePerMonth: String(loc.totalPricePerMonth ?? ''),
        isManualTotal: loc.isManualTotal !== undefined ? Boolean(loc.isManualTotal) : true
      };
      row.totalPricePerMonth = calcLocationTotal(row);
      return row;
    });
  }

  // Legacy migration on read: map single bidder-level values into locations[0]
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
      daysPerMonth: String(l.daysPerMonth ?? ''),
      totalPricePerMonth: idx === 0 ? legacyTotal : '',
      isManualTotal: Boolean(idx === 0 && legacyTotal)
    };
    if (!row.totalPricePerMonth && (row.rateWithCommission || row.rateWithoutCommission)) {
      row.totalPricePerMonth = calcLocationTotal(row);
    } else if (row.totalPricePerMonth) {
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
  DEFAULT_JANITORIAL_LOCATIONS,
  calcLocationTotal,
  getBidderJanitorialLocations,
  calcJanitorialTotals
};