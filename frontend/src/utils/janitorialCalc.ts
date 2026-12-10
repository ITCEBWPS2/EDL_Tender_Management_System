const parseNum = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/,/g, '').trim();
  if (!s || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export interface JanitorialLocationRow {
  locationName: string;
  janitors: string;
  supervisors: string;
  rateWithCommission?: string;
  rateWithoutCommission?: string;
  daysPerMonth?: string;
  totalPricePerMonth: string;
  isManualTotal?: boolean;
}

export const DEFAULT_JANITORIAL_LOCATIONS: Array<{
  name: string;
  janitors: string;
  supervisors: string;
  daysPerMonth?: string;
}> = [
  { name: 'Office of Electrical Engineer (Horana)', janitors: '2', supervisors: '' },
  { name: 'Horana Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Ingiriya Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Bulathsinghala Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Moragahahena Consumer Service Centre', janitors: '1', supervisors: '' },
  { name: 'Horana Area', janitors: '', supervisors: '1' }
];

export const calcLocationTotal = (loc: Partial<JanitorialLocationRow>): string => {
  const manual = parseNum(loc.totalPricePerMonth);
  if (manual !== null) {
    return String(Math.round(manual * 100) / 100);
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
        return String(Math.round((jan + sup) * rate * days * 100) / 100);
      }
    }
  }

  return '';
};

export const getBidderJanitorialLocations = (
    bidder: any,
    fallbackRows?: Array<{ name?: string; janitors?: string; supervisors?: string; daysPerMonth?: string }>
): JanitorialLocationRow[] => {
  const baseRows = fallbackRows && fallbackRows.length > 0 ? fallbackRows : DEFAULT_JANITORIAL_LOCATIONS;

  if (bidder && Array.isArray(bidder.locations) && bidder.locations.length > 0) {
    return bidder.locations.map((loc: any) => {
      const row: JanitorialLocationRow = {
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
    const row: JanitorialLocationRow = {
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
    }
    return row;
  });
};

export interface JanitorialTotals {
  d: string;
  e: string;
  f: string;
  g: string;
  totalPerYear: string;
}

export const calcJanitorialTotals = (
    bidder: any,
    fallbackRows?: Array<{ name?: string; janitors?: string; supervisors?: string; daysPerMonth?: string }>
): JanitorialTotals => {
  const row = bidder && typeof bidder === 'object' ? bidder : {};
  const vals = row.values && typeof row.values === 'object' ? row.values : {};

  let d: number | null = null;
  if (Array.isArray(row.locations) && row.locations.length > 0) {
    const locNums = row.locations
        .map((l: any) => parseNum(calcLocationTotal(l)))
        .filter((n: number | null): n is number => n !== null);
    if (locNums.length > 0) {
      d = Math.round(locNums.reduce((a: number, b: number) => a + b, 0) * 100) / 100;
    }
  } else {
    d = parseNum(vals.pricePerMonthExclVat ?? row.pricePerMonthExclVat);
  }

  const e = parseNum(vals.materialsPricePerMonth ?? row.materialsPricePerMonth);
  const g = parseNum(vals.vatPerMonth ?? row.vatPerMonth);
  const legacyYear = parseNum(
      vals.totalPricePerYearWithVat ?? vals.totalPerYearWithVat ?? row.totalPricePerYearWithVat ?? row.totalPerYearWithVat
  );

  const dStr = d !== null ? String(Math.round(d * 100) / 100) : '';
  const eStr = e !== null ? String(Math.round(e * 100) / 100) : '';
  const gStr = g !== null ? String(Math.round(g * 100) / 100) : '';

  if (d === null && e === null && g === null) {
    return {
      d: '',
      e: '',
      f: '',
      g: '',
      totalPerYear: legacyYear !== null ? String(Math.round(legacyYear * 100) / 100) : ''
    };
  }

  if (e === null && g === null && d !== null && !(Array.isArray(row.locations) && row.locations.length > 0)) {
    return {
      d: dStr,
      e: '',
      f: '',
      g: '',
      totalPerYear: legacyYear !== null ? String(Math.round(legacyYear * 100) / 100) : ''
    };
  }

  const fVal = Math.round(((d ?? 0) + (e ?? 0)) * 100) / 100;
  const iVal = Math.round((fVal + (g ?? 0)) * 12 * 100) / 100;

  return {
    d: dStr,
    e: eStr,
    f: String(fVal),
    g: gStr,
    totalPerYear: String(iVal)
  };
};