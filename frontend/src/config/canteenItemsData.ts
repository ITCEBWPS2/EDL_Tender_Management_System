import rawSeedItems from '../../../data/canteenItems.json';

export interface CanteenSeedItem {
  sn: number;
  description: string;
  qty: string | null;
  qtyRowSpan?: number;
}

export interface CanteenItem {
  sn: number;
  no: number;
  description: string;
  qty: string;
  qtyRowSpan?: number;
  qtyMergedIntoPrev?: boolean;
}

export const CANTEEN_COL_PCT = [6, 38, 14, 14, 14, 14];

export function normalizeCanteenItems(seedRows: CanteenSeedItem[]): CanteenItem[] {
  const normalized: CanteenItem[] = [];
  let skipQtyRemaining = 0;
  for (const row of seedRows) {
    const qtyMergedIntoPrev = skipQtyRemaining > 0;
    if (skipQtyRemaining > 0) skipQtyRemaining -= 1;
    const span = row.qtyRowSpan && row.qtyRowSpan > 1 ? row.qtyRowSpan : undefined;
    if (!qtyMergedIntoPrev && span) {
      skipQtyRemaining = span - 1;
    }
    normalized.push({
      sn: row.sn,
      no: row.sn,
      description: row.description || '',
      qty: row.qty ?? '',
      qtyRowSpan: span,
      qtyMergedIntoPrev
    });
  }
  return normalized;
}

export const CANTEEN_MASTER_ITEMS: CanteenItem[] = normalizeCanteenItems(
  rawSeedItems as CanteenSeedItem[]
);

export function formatCanteenDate(dateVal: string | Date | null | undefined): string {
  if (!dateVal) return '';
  if (typeof dateVal === 'string') {
    const iso = dateVal.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}.${iso[2]}.${iso[3]}`;
    const dmy = dateVal.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (dmy) return `${dmy[3]}.${dmy[2]}.${dmy[1]}`;
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

export function formatCanteenTime(timeVal: string | null | undefined): string {
  const raw = String(timeVal || '').trim();
  if (!raw) return 'පෙ.ව.10.00';
  if (/^(පෙ\.ව\.|ප\.ව\.)/.test(raw)) return raw;
  const m = raw.match(/^(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?)?$/i);
  if (!m) return raw;
  let hh = parseInt(m[1], 10);
  const mm = m[2];
  const meridiem = (m[3] || '').toLowerCase();
  const isPm = meridiem.startsWith('p') || (!meridiem && hh >= 12);
  if (hh > 12) hh -= 12;
  const hhStr = String(hh).padStart(2, '0');
  return `${isPm ? 'ප.ව.' : 'පෙ.ව.'}${hhStr}.${mm}`;
}

export function buildCanteenTitleLine1(sheetDesc?: string, tenderDesc?: string): string {
  const desc = String(sheetDesc || tenderDesc || '');
  const secMatch = desc.match(/(අංශ\s*\d+|Division\s*\d+|Section\s*\d+)/i);
  const sectionLabel = secMatch ? secMatch[1] : 'අංශ 03';
  return `ඉලෙක්ට්‍රිසිටි ඩිස්ට්‍රිබියුෂන් ලංකා (ප්‍රයිවට්) ලිමිටඩ් ආයතනයේ ${sectionLabel} කාර්යාලයේ ආපන ශාලාව පවත්වාගෙන යාම සඳහා`;
}

export function splitBidderNameAddress(bidder: any): { name: string; address: string } {
  if (!bidder) return { name: '', address: '' };
  if (bidder.applicantName !== undefined || bidder.applicantAddress !== undefined) {
    return {
      name: String(bidder.applicantName || '').trim(),
      address: String(bidder.applicantAddress || '').trim()
    };
  }
  const explicitName = String(bidder.name || '').trim();
  const explicitAddr = String(bidder.address || '').trim();
  if (explicitName && explicitAddr) {
    return { name: explicitName, address: explicitAddr };
  }
  const raw = String(bidder.nameAndAddress || bidder.bidderNameAddress || explicitName || '').trim();
  if (!raw) return { name: '', address: explicitAddr };
  const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 1) {
    return { name: lines[0], address: explicitAddr };
  }
  return { name: lines[0], address: lines.slice(1).join(', ') };
}

export function paginateCanteenItems(
  items: CanteenItem[],
  firstPageBudgetPx = 658,
  nextPageBudgetPx = 928
): CanteenItem[][] {
  const pages: CanteenItem[][] = [];
  let current: CanteenItem[] = [];
  let used = 0;
  let budget = firstPageBudgetPx;

  let i = 0;
  while (i < items.length) {
    const span = items[i].qtyRowSpan && items[i].qtyRowSpan! > 1 ? items[i].qtyRowSpan! : 1;
    const group = items.slice(i, i + span);
    let groupHeight = 0;
    for (const row of group) {
      const lines = row.description.length > 46 ? 2 : 1;
      groupHeight += lines === 2 ? 28.4 : 15.8;
    }
    if (span > 1 && group[0].qty && group[0].qty.length > 35) {
      groupHeight = Math.max(groupHeight, 53);
    }

    if (current.length > 0 && used + groupHeight > budget) {
      pages.push(current);
      current = [];
      used = 0;
      budget = nextPageBudgetPx;
    }
    current.push(...group);
    used += groupHeight;
    i += span;
  }

  if (current.length > 0) {
    pages.push(current);
  }
  return pages;
}
