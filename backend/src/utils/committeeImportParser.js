const XLSX = require('xlsx');

const VALID_COMMITTEE_PATTERNS = [
  /^WPSII\/(T|Q)\/\d{4}\/\d{2,4}$/,
  /^WPSII\/SupReg\d{4}\/\d{2}(-\d{2})?(\([A-Z]\))?$/
];

function normalizeCommitteeNumber(raw) {
  const original = String(raw ?? '').trim();
  if (!original) {
    return { value: '', original, valid: false, autoFixed: false, reason: 'Empty committee number' };
  }

  // Remove stray non-ASCII characters and collapse spaces
  let cleaned = original
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, '')
    .trim();

  // Uppercase the WPSII/(T|Q|SupReg) prefix
  cleaned = cleaned.replace(/^wpsii\/(t|q)\b/i, (_, tq) => `WPSII/${tq.toUpperCase()}`);
  cleaned = cleaned.replace(/^wpsii\/supreg/i, 'WPSII/SupReg');

  let autoFixed = false;
  // Fix missing slash: WPSII/T2024/140 -> WPSII/T/2024/140
  const missingSlash = cleaned.match(/^WPSII\/(T|Q)(\d{4}\/\d{2,4})$/i);
  if (missingSlash) {
    cleaned = `WPSII/${missingSlash[1].toUpperCase()}/${missingSlash[2]}`;
    autoFixed = true;
  }

  const valid = VALID_COMMITTEE_PATTERNS.some((re) => re.test(cleaned));
  return {
    value: cleaned,
    original,
    valid,
    autoFixed: autoFixed || (valid && cleaned !== original),
    reason: valid ? '' : 'Invalid number'
  };
}

function normalizeStaffKey(raw) {
  let s = String(raw || '').trim();
  if (!s) return { key: '', initials: '', surname: '' };

  // Remove everything in parentheses
  s = s.replace(/\([^)]*\)/g, ' ');

  // Remove titles and designation/department words
  s = s
    .replace(/\b(eng|mr|mrs|ms|dr|miss|prof)\.?\b/gi, ' ')
    .replace(
      /\b(ce|ee|me|dgm|aa|acc|assist|account|acount|clerk|ito|es|ea|planning|con|dm|em|mm|p&d|dcc|cc|rev|exp|civil|engineer|cw&b|cw|&)\b/gi,
      ' '
    )
    .replace(/[-,/]/g, ' ');

  // Put a space after every dot so "A.L.A.Dilrukshi" -> "A. L. A. Dilrukshi"
  s = s.replace(/\./g, '. ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!s) return { key: '', initials: '', surname: '' };

  const tokens = s.split(' ').filter(Boolean);
  const initialTokens = [];
  const nameTokens = [];
  for (const tok of tokens) {
    if (/^[a-z]\.?$/.test(tok)) {
      initialTokens.push(tok.replace(/\./g, ''));
    } else if (/^([a-z]\.)+$/.test(tok)) {
      initialTokens.push(...tok.split('.').filter(Boolean));
    } else {
      nameTokens.push(tok.replace(/\./g, ''));
    }
  }

  const initials = initialTokens.join('');
  const surname = nameTokens.filter(Boolean).join(' ');
  const key = `${initials} ${surname}`.trim();
  return { key, initials, surname };
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function matchStaffMember(rawName, staffList) {
  const parsed = normalizeStaffKey(rawName);
  if (!parsed.key) {
    return { staffId: null, staffName: '', confidence: 'Not found' };
  }

  let bestMedium = null;

  for (const st of staffList) {
    const stParsed = normalizeStaffKey(st.name || st.fullName || '');
    if (!stParsed.key) continue;

    if (parsed.key === stParsed.key) {
      return { staffId: String(st._id), staffName: st.name, confidence: 'High' };
    }

    if (
      parsed.surname &&
      parsed.surname === stParsed.surname &&
      parsed.initials &&
      stParsed.initials &&
      parsed.initials[0] === stParsed.initials[0]
    ) {
      return { staffId: String(st._id), staffName: st.name, confidence: 'High' };
    }

    if (parsed.surname && stParsed.surname && levenshtein(parsed.surname, stParsed.surname) <= 2) {
      bestMedium = { staffId: String(st._id), staffName: st.name, confidence: 'Medium' };
    }
  }

  return bestMedium || { staffId: null, staffName: '', confidence: 'Not found' };
}

function autoMapCommitteeHeaders(headers) {
  const map = {};
  headers.forEach((h, idx) => {
    const k = String(h || '').toLowerCase().trim();
    if (!k) return;
    if (map.committeeNumber === undefined && /(tender\s*number|committee\s*number)/i.test(k)) {
      map.committeeNumber = idx;
    } else if (map.chairman === undefined && /chairman/i.test(k)) {
      map.chairman = idx;
    } else if (map.member1 === undefined && /member\s*1\b/i.test(k)) {
      map.member1 = idx;
    } else if (map.member2 === undefined && /member\s*2\b/i.test(k)) {
      map.member2 = idx;
    } else if (map.member3 === undefined && /(member\s*3\b|other)/i.test(k)) {
      map.member3 = idx;
    }
  });
  return map;
}

function parseCommitteeExcel(buffer, { sheetName, columnMapping } = {}) {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheets = wb.SheetNames || [];
  if (sheets.length === 0) {
    throw new Error('The uploaded file contains no sheets.');
  }

  const targetSheet =
    (sheetName && sheets.includes(sheetName) ? sheetName : null) ||
    (sheets.includes('Pending TEC') ? 'Pending TEC' : sheets[0]);

  const rows = XLSX.utils.sheet_to_json(wb.Sheets[targetSheet], { header: 1, defval: '' });
  const headerIdx = rows.findIndex((r) =>
    r.some((c) => /(tender\s*number|committee\s*number)/i.test(String(c || '')))
  );
  if (headerIdx === -1) {
    throw new Error('Could not find header row containing "Tender Number" or "Committee Number".');
  }

  const detectedColumns = rows[headerIdx].map((c) => String(c || '').trim());
  const mapping =
    columnMapping && Object.keys(columnMapping).length > 0
      ? columnMapping
      : autoMapCommitteeHeaders(detectedColumns);

  const rawRows = [];
  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r || r.every((c) => String(c || '').trim() === '')) continue;

    const get = (field) => {
      const idx = mapping[field];
      return idx !== undefined && idx !== null && idx >= 0 ? String(r[idx] ?? '').trim() : '';
    };

    rawRows.push({
      rowNumber: i + 1,
      committeeNumberRaw: get('committeeNumber'),
      chairmanRaw: get('chairman'),
      member1Raw: get('member1'),
      member2Raw: get('member2'),
      member3Raw: get('member3')
    });
  }

  return {
    sheets,
    selectedSheet: targetSheet,
    headerRow: headerIdx + 1,
    detectedColumns,
    columnMapping: mapping,
    rawRows
  };
}

module.exports = {
  normalizeCommitteeNumber,
  normalizeStaffKey,
  matchStaffMember,
  autoMapCommitteeHeaders,
  parseCommitteeExcel
};
