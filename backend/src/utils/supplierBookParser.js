const XLSX = require('xlsx');
const mammoth = require('mammoth');
const { normalizeSriLankanPhone } = require('./phone');

const EMAIL_FIND_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+(?:\.[a-zA-Z]{2,}|com|lk|net|org)/gi;
const STRICT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

const AREA_ALIASES = new Map([
  ["sri j'pura", 'Sri Jayawardenepura'],
  ['sri jpura', 'Sri Jayawardenepura'],
  ['sri jayawardanapura', 'Sri Jayawardenepura'],
  ['sri jayawardhanapura', 'Sri Jayawardenepura'],
  ['sri jayawardenepura', 'Sri Jayawardenepura'],
  ['homagama', 'Homagama'],
  ['horana', 'Horana'],
  ['bandaragama', 'Bandaragama'],
  ['avissawella', 'Avissawella'],
  ['avisawella', 'Avissawella']
]);

function normalizeAreaName(raw) {
  const cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/^no\.?\s*\d+\s*/i, '')
    .trim();
  if (!cleaned) return '';
  const key = cleaned.toLowerCase().replace(/’/g, "'");
  return AREA_ALIASES.get(key) || cleaned;
}

function normalizeSupplierName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\(\s*pvt\s*\)/gi, '')
    .replace(/\b(pvt|private|ltd|limited|plc|inc|co|company)\b/gi, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function diceSimilarity(a, b) {
  const s1 = normalizeSupplierName(a);
  const s2 = normalizeSupplierName(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return s1 === s2 ? 1 : 0;
  const bigrams = new Map();
  for (let i = 0; i < s1.length - 1; i++) {
    const bg = s1.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bg = s2.slice(i, i + 2);
    const count = bigrams.get(bg) || 0;
    if (count > 0) {
      bigrams.set(bg, count - 1);
      hits++;
    }
  }
  return (2 * hits) / (s1.length - 1 + (s2.length - 1));
}

function stripFormulaPrefix(val) {
  const s = String(val ?? '').trim();
  if (!s) return '';
  // Strip spreadsheet formula injection (=, +func, -func, @SUM) while preserving valid phone numbers like +94771234567
  if (/^=/.test(s)) return s.replace(/^=+/, '').trim();
  if (/^[+-](?![0-9\s().-])/.test(s)) return s.slice(1).trim();
  if (/^@(?=[A-Za-z]+\()/.test(s)) return s.slice(1).trim();
  return s;
}

function isEmailLike(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  return /@/.test(s) && /\.[a-z]{2,}|@(gmail|yahoo|hotmail|outlook|slt)/i.test(s);
}

function isPhoneLike(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  const cleaned = s.replace(/[\s\-().+/]/g, '');
  return /^\d{7,15}$/.test(cleaned);
}

function isAddressLikeName(name) {
  const s = String(name || '').trim();
  if (!s) return true;
  if (isEmailLike(s)) return true;
  if (isPhoneLike(s)) return true;
  if (/^\s*[.,;:\-]+\s*$/.test(s)) return true;
  if (/^no\.?\s*[a-z0-9/]/i.test(s)) return true;
  if (/^\d{1,5}[A-Za-z0-9/\-\s]*,/.test(s)) return true;
  if (/^(lot|plot|level|floor)\s+\d/i.test(s)) return true;
  if (/^(complex|colombo\s*\d+|gampaha|kalutara|kandy|road|mw|mawatha|parkland\s+level)/i.test(s)) return true;
  if (/\b(rd|road|mw|mawatha|street|lane)\b/i.test(s) && /^\d|park\s*street/i.test(s)) return true;
  if (/^(avissawella|bandaragama|homagama|horana|sri\s*j['’]?pura|jayawardanapura|sri\s*jayawardenepura|nawala|nugegoda|panadura|moratuwa|dehiwala|kaduwela|maharagama|wattala|kelaniya|negombo)\.?$/i.test(s)) return true;
  if (/^[^,]+,\s*(colombo|paduk+a?s?|homagama|horana|panadura|kaduwela|nugegoda|gampaha)\.?$/i.test(s)) return true;
  return false;
}

function checkEmailWithSuggestions(rawEmailText) {
  if (!rawEmailText) return { emails: [], issues: [], suggestions: [] };
  // Split glued emails on one line like "a@foo.lkb@bar.com"
  const unglued = String(rawEmailText).replace(
    /(\.(?:com\.lk|lk|com|net|org|edu|gov))(?=[a-zA-Z0-9._%+-]+@)/gi,
    '$1 '
  );
  const matches = unglued.toLowerCase().match(EMAIL_FIND_REGEX) || [];
  const emails = [];
  const seen = new Set();
  const issues = [];
  const suggestions = [];

  for (const m of matches) {
    let e = m.trim().replace(/[.,;]+$/, '');
    if (!e) continue;

    let fixed = e;
    if (/@gmailcom$/i.test(e)) fixed = e.replace(/@gmailcom$/i, '@gmail.com');
    else if (/@yahoocom$/i.test(e)) fixed = e.replace(/@yahoocom$/i, '@yahoo.com');
    else if (/@hotmailcom$/i.test(e)) fixed = e.replace(/@hotmailcom$/i, '@hotmail.com');
    else if (/@gmail\.co$/i.test(e)) fixed = e.replace(/@gmail\.co$/i, '@gmail.com');
    else if (/@sltnet\.l$/i.test(e)) fixed = e.replace(/@sltnet\.l$/i, '@sltnet.lk');
    else if (!/\.[a-z]{2,}$/i.test(e) && /com$/i.test(e)) {
      fixed = e.replace(/com$/i, '.com');
    }

    if (fixed !== e) {
      if (!issues.includes('Check email')) issues.push('Check email');
      suggestions.push(`Auto-fixed ${e} -> ${fixed}`);
      e = fixed;
    }

    const domain = e.split('@')[1] || '';
    const suspicious = /[a-z]1\.(com|lk|net)$/i.test(domain) || !STRICT_EMAIL_REGEX.test(e);
    if (suspicious) {
      if (!issues.includes('Check email')) issues.push('Check email');
      suggestions.push(`Check domain spelling: ${e}`);
    }

    if (!seen.has(e)) {
      seen.add(e);
      emails.push(e);
    }
  }

  if (emails.length === 0 && /@/.test(unglued)) {
    issues.push('Check email');
    suggestions.push(`Unrecognized email format: ${String(rawEmailText).trim()}`);
  }

  return { emails, issues, suggestions };
}

function expandAndNormalizePhones(rawText) {
  if (!rawText) return { phones: [], foreignPhones: [], invalidPhones: [] };
  const text = String(rawText)
    .replace(/\b(fax|tel|telephone|phone|mob|mobile|ext|t\/p)\s*:?\s*/gi, ' ')
    .trim();

  // Split lines / separators carefully, keeping range patterns like "011 2564454-55" or "011 2564454/55"
  const tokens = text
    .split(/[\r\n,;&]+|\s{2,}/)
    .map((t) => t.trim())
    .filter(Boolean);

  const expandedTokens = [];
  for (const tok of tokens) {
    // Handle "/" between full numbers vs short suffix: e.g. "011 2564454/55" vs "0112564454 / 0112564455"
    const slashParts = tok.split(/\s*\/\s*/).filter(Boolean);
    if (slashParts.length === 2 && /^\d{1,3}$/.test(slashParts[1])) {
      const baseDigits = slashParts[0].replace(/\D/g, '');
      const suf = slashParts[1];
      expandedTokens.push(baseDigits);
      if (baseDigits.length >= 9 && suf.length <= 3) {
        expandedTokens.push(baseDigits.slice(0, baseDigits.length - suf.length) + suf);
      }
      continue;
    }

    for (const sub of slashParts) {
      // Handle suffix range "011 2564454-55" or "011 436151-171"
      const rangeMatch = sub.match(/^([+\d\s()]+?)[-–](\d{1,3})$/);
      if (rangeMatch && rangeMatch[1].replace(/\D/g, '').length >= 9) {
        const baseDigits = rangeMatch[1].replace(/\D/g, '');
        const suf = rangeMatch[2];
        expandedTokens.push(baseDigits);
        expandedTokens.push(baseDigits.slice(0, baseDigits.length - suf.length) + suf);
      } else {
        expandedTokens.push(sub);
      }
    }
  }

  const phones = [];
  const foreignPhones = [];
  const invalidPhones = [];
  const seen = new Set();

  for (const part of expandedTokens) {
    if (!part || part === '-' || part === '.') continue;
    const res = normalizeSriLankanPhone(part);
    if (res.status === 'valid') {
      if (!seen.has(res.value)) {
        seen.add(res.value);
        phones.push(res.value);
      }
    } else if (res.status === 'foreign') {
      if (!seen.has(res.value)) {
        seen.add(res.value);
        phones.push(res.value);
        foreignPhones.push(res);
      }
    } else if (res.status === 'invalid') {
      // Also test splitting whitespace-separated numbers on the same line (e.g. "0112345678 0771234567")
      const spaceChunks = part.split(/\s+(?=0\d{1,2}|\+94)/).map((x) => x.trim()).filter(Boolean);
      if (spaceChunks.length > 1) {
        for (const sc of spaceChunks) {
          const r2 = normalizeSriLankanPhone(sc);
          if (r2.status === 'valid' || r2.status === 'foreign') {
            if (!seen.has(r2.value)) {
              seen.add(r2.value);
              phones.push(r2.value);
              if (r2.status === 'foreign') foreignPhones.push(r2);
            }
          } else {
            invalidPhones.push(r2);
          }
        }
      } else {
        invalidPhones.push(res);
      }
    }
  }

  return { phones, foreignPhones, invalidPhones };
}

function cleanAddress(lines) {
  return (Array.isArray(lines) ? lines : [lines])
    .map((l) =>
      String(l || '')
        .replace(/\s+\./g, '.')
        .replace(/,\s*\./g, ',')
        .replace(/^[\s.,;:-]+/, '')
        .replace(/[,.\s;]+$/, '')
        .trim()
    )
    .filter((l) => l && !/^[.,;:-]+$/.test(l))
    .join(', ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*,+/g, ',')
    .trim();
}

function cleanCompanyName(raw) {
  return String(raw || '')
    .replace(/\s+\./g, '.')
    .replace(/,\s*\./g, '')
    .replace(/^[\s.,;:-]+/, '')
    .replace(/[,;\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCategoryHeader(raw) {
  const str = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+\./g, '')
    .replace(/[.\s]+$/, '')
    .trim();
  if (!str) return null;

  // Match Category -(M-01) or Category -(S- 07 ) : ...
  const codeMatch = str.match(/\(\s*([A-Za-z])\s*[-]?\s*(\d{1,2})\s*\)/);
  const code = codeMatch ? `${codeMatch[1].toUpperCase()}-${codeMatch[2].padStart(2, '0')}` : '';
  const name = str
    .replace(/^Category\s*[-–:]?\s*/i, '')
    .replace(/\(\s*[A-Za-z]\s*[-]?\s*\d{1,2}\s*\)\s*[-–:]?\s*/, '')
    .replace(/^[:\-–\s]+/, '')
    .trim();

  if (!name && !code) return null;
  return { code, name: name || str };
}

function mergeOrdinalSuperscripts(lineItems) {
  // Items already belong to one cell box. Sort by y desc, x asc.
  const sorted = [...lineItems].sort((a, b) => (b.y - a.y) || (a.x - b.x));
  const lines = [];
  for (const it of sorted) {
    const str = it.str.trim();
    if (!str) continue;
    // If it's a pure ordinal superscript ("st", "nd", "rd", "th"), attach to the line whose baseline is closest within 7pt
    if (/^(st|nd|rd|th)$/i.test(str) && lines.length > 0) {
      let bestLine = null;
      let bestDist = Infinity;
      for (const ln of lines) {
        const d = Math.abs(ln.y - it.y);
        if (d <= 7.5 && d < bestDist) {
          bestDist = d;
          bestLine = ln;
        }
      }
      if (bestLine) {
        bestLine.items.push(it);
        continue;
      }
    }
    const last = lines.find((ln) => Math.abs(ln.y - it.y) <= 3.5);
    if (last) {
      last.items.push(it);
    } else {
      lines.push({ y: it.y, items: [it] });
    }
  }

  return lines.map((ln) => {
    ln.items.sort((a, b) => a.x - b.x);
    const lineHasAt = ln.items.some((i) => i.str.includes('@'));
    let text = '';
    for (let i = 0; i < ln.items.length; i++) {
      const cur = ln.items[i].str.trim();
      const prev = i > 0 ? ln.items[i - 1].str.trim() : '';
      const gap =
        i > 0
          ? ln.items[i].x - (ln.items[i - 1].x + (ln.items[i - 1].w || prev.length * 4.5))
          : 10;
      if (!text) {
        text = cur;
      } else if (/^(st|nd|rd|th)$/i.test(cur) && /\d$/.test(prev)) {
        text += cur;
      } else if (/^[.,;:)]$/.test(cur)) {
        text += cur;
      } else if (lineHasAt && gap < 3.5 && !/^\d{2,}/.test(cur) && !/\d{4,}$/.test(prev)) {
        text += cur;
      } else {
        text += ' ' + cur;
      }
    }
    return text.replace(/\s+/g, ' ').trim();
  });
}

function splitNameAndAddressLines(lines) {
  const cleaned = lines
    .map((l) => l.replace(/\s+\./g, '.').trim())
    .filter((l) => l && !/^[.,;:\-]+$/.test(l));
  if (cleaned.length === 0) return { name: '', address: '' };
  if (cleaned.length === 1) {
    return { name: cleanCompanyName(cleaned[0]), address: '' };
  }

  // First line is company name unless line 2 is clearly a company suffix continuation and not an address
  let splitIdx = 1;
  const line0 = cleaned[0];
  const line1 = cleaned[1];
  const looksLikeAddressStart =
    /^(no\.?\s|lot\s|plot\s|level\s|floor\s|park\s|parkland|bldg|building|suite\s|p\.?o\.?\s*box|\d+|“|"|‘|'|Colombo|Nugegoda|Dehiwala|Kaduwela|Homagama|Horana|Panadura|Rajagiriya|Moratuwa|Maharagama|Wattala|Ja-?Ela|Kelaniya|Negombo|Galle|Gampaha|Kandy|Boralesgamuwa|Piliyandala|Ratmalana|Athurugiriya|Mt\.?\s*Lavinia|Weedagama|Yahalakotunna|Aluthwatta)/i.test(
      line1
    );
  const line0IncompleteCompany =
    !/(\(pvt\)\s*ltd\.?|limited|plc|company|enterprises|traders|services|electricals|construction|constructions|engineers|industries|agency)\s*[.,]?$/i.test(
      line0
    ) &&
    /^(and|&|\(pvt\)|ltd|limited|plc|services|engineering|industries|solutions|enterprises|international|technologies|systems|company)\b/i.test(
      line1
    );

  if (!looksLikeAddressStart && line0IncompleteCompany) {
    splitIdx = 2;
  }

  const name = cleanCompanyName(cleaned.slice(0, splitIdx).join(' '));
  const address = cleanAddress(cleaned.slice(splitIdx));
  return { name, address };
}

function getOverlapY(a1, a2, b1, b2) {
  return Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));
}

async function parseRegistrationBookPdf(buffer) {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = Buffer.isBuffer(buffer)
    ? new Uint8Array(buffer)
    : buffer instanceof Uint8Array
      ? buffer
      : new Uint8Array(buffer);
  const doc = await pdfjsLib.getDocument({ data, verbosity: 0 }).promise;
  const OPS = pdfjsLib.OPS;

  const suppliers = [];
  const warnings = [];
  const detectedCategories = new Map();

  let currentCategory = { code: '', name: 'General' };
  let currentArea = '';
  let lastCols = {
    indexMaxX: 112,
    areaRange: null,
    nameRange: [110, 355],
    contactRange: [350, 488],
    faxRange: [485, 580]
  };

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const [tc, op] = await Promise.all([page.getTextContent(), page.getOperatorList()]);

    const rawItems = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4];
      const y = it.transform[5];
      const h = Math.abs(it.transform[3] || it.height || 9);
      const w = it.width || 0;
      const str = it.str;
      // Ignore bottom page number
      if (/^\d{1,3}$/.test(str.trim()) && y < 40 && x > 200 && x < 400) continue;
      rawItems.push({ x, y, h, w, cy: y + h * 0.35, str });
    }

    const boxes = [];
    for (let i = 0; i < op.fnArray.length; i++) {
      if (op.fnArray[i] === OPS.constructPath) {
        const mm = op.argsArray[i][2];
        if (mm && mm.length >= 4) {
          const x1 = mm[0];
          const y1 = mm[1];
          const x2 = mm[2];
          const y2 = mm[3];
          if (x2 - x1 > 18 && y2 - y1 > 5 && x1 >= 55 && x2 <= 605) {
            boxes.push({ x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 });
          }
        }
      }
    }

    // 1. Detect page Category header from items (joining lines near y > 600 before table column header)
    const tableHeaderItems = rawItems.filter((it) =>
      /Name\s*(&|and|of)\s*(the\s*)?(Address|Company|Contractor)|Contact Details|Telephone No|Telephon No/i.test(it.str)
    );
    const headerRowY = tableHeaderItems.length > 0 ? Math.max(...tableHeaderItems.map((t) => t.y)) : null;

    // Look for "Category" item above tableHeaderY (or top half if no headerRowY)
    const catStartItem = rawItems.find(
      (it) => /^\s*Category\b/i.test(it.str) && (headerRowY === null || it.y > headerRowY)
    );
    if (catStartItem) {
      const catBottomLimit = headerRowY !== null ? headerRowY + 12 : catStartItem.y - 50;
      const catItems = rawItems
        .filter(
          (it) =>
            it.y <= catStartItem.y + 4 &&
            it.y >= catBottomLimit &&
            !/^List of Registered Suppliers/i.test(it.str) &&
            !/^(Index|No|Name\s*(&|and)|Contact|Fax|Area)/i.test(it.str.trim())
        )
        .sort((a, b) => (Math.round(b.y) - Math.round(a.y)) || (a.x - b.x));

      // Combine same-y tokens smoothly (handle split "(S-" "0" "7" "):")
      const groupedCatLines = [];
      for (const ci of catItems) {
        const prev = groupedCatLines.find((l) => Math.abs(l.y - ci.y) <= 4);
        if (prev) prev.items.push(ci);
        else groupedCatLines.push({ y: ci.y, items: [ci] });
      }
      const catText = groupedCatLines
        .map((ln) => {
          ln.items.sort((a, b) => a.x - b.x);
          let lineStr = '';
          for (let i = 0; i < ln.items.length; i++) {
            const cur = ln.items[i].str;
            if (!lineStr) lineStr = cur;
            else if (
              ln.items[i].x - (ln.items[i - 1].x + (ln.items[i - 1].str.length * 4.5)) < 4 &&
              (/[-(\s]$/.test(lineStr) || /^[)\]:\d.]/.test(cur.trim()))
            ) {
              lineStr += cur.trim();
            } else {
              lineStr += ' ' + cur.trim();
            }
          }
          return lineStr.trim();
        })
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      const parsedCat = parseCategoryHeader(catText);
      if (parsedCat) {
        currentCategory = parsedCat;
        currentArea = ''; // Reset area when starting a new category
        const catKey = `${parsedCat.code}|${parsedCat.name}`;
        if (!detectedCategories.has(catKey)) {
          detectedCategories.set(catKey, parsedCat);
        }
      }
    }

    // 2. Detect Column layout from header boxes on this page (or inherit from lastCols)
    let pageCols = lastCols;
    if (headerRowY !== null) {
      const hdrBoxes = boxes.filter(
        (b) => Math.abs((b.y1 + b.y2) / 2 - headerRowY) <= 18 && b.h <= 40
      );
      const findBoxFor = (regex) =>
        hdrBoxes.find((b) =>
          regex.test(
            rawItems
              .filter((it) => it.x >= b.x1 - 2 && it.x <= b.x2 + 2 && it.cy >= b.y1 - 2 && it.cy <= b.y2 + 2)
              .map((i) => i.str)
              .join(' ')
          )
        );
      const idxB = findBoxFor(/Index/i);
      const areaB = findBoxFor(/^Area$/i);
      const nameB = findBoxFor(/Name\s*(&|and|of)/i);
      const contactB = findBoxFor(/Contact|Telephon/i);
      const faxB = findBoxFor(/Fax/i);

      if (nameB) {
        pageCols = {
          indexMaxX: idxB ? idxB.x2 : areaB ? areaB.x1 : nameB.x1,
          areaRange: areaB ? [areaB.x1, areaB.x2] : null,
          nameRange: [nameB.x1, nameB.x2],
          contactRange: contactB ? [contactB.x1, contactB.x2] : [nameB.x2, faxB ? faxB.x1 : 560],
          faxRange: faxB ? [faxB.x1, faxB.x2] : null
        };
        lastCols = pageCols;
      }
    }

    // 3. Identify Name Boxes for rows (excluding header row)
    const rawNameBoxes = boxes.filter(
      (b) =>
        Math.abs(b.x1 - pageCols.nameRange[0]) <= 18 &&
        b.w >= 140 &&
        b.h >= 12 &&
        b.h < 220 &&
        (headerRowY === null || b.y2 < headerRowY - 3)
    );

    // Deduplicate identical Y boxes
    rawNameBoxes.sort((a, b) => b.y2 - a.y2);
    const nameBoxes = [];
    for (const nb of rawNameBoxes) {
      const existing = nameBoxes.find(
        (e) => Math.abs(e.y1 - nb.y1) <= 2 && Math.abs(e.y2 - nb.y2) <= 2
      );
      if (!existing) nameBoxes.push(nb);
    }

    // Pre-collect Contact Boxes & Area Boxes
    const contactBoxes = boxes.filter(
      (b) =>
        Math.abs(b.x1 - pageCols.contactRange[0]) <= 18 &&
        b.w >= 70 &&
        (headerRowY === null || b.y2 < headerRowY - 3)
    );
    const areaBoxes = pageCols.areaRange
      ? boxes.filter(
          (b) =>
            Math.abs(b.x1 - pageCols.areaRange[0]) <= 18 &&
            b.w >= 35 &&
            b.w <= 120 &&
            (headerRowY === null || b.y2 < headerRowY - 3)
        )
      : [];
    const indexBoxes = boxes.filter(
      (b) =>
        b.x1 >= 60 &&
        b.x2 <= pageCols.indexMaxX + 10 &&
        b.w >= 18 &&
        b.w <= 60 &&
        (headerRowY === null || b.y2 < headerRowY - 3)
    );
    const faxBoxes = pageCols.faxRange
      ? boxes.filter(
          (b) =>
            Math.abs(b.x1 - pageCols.faxRange[0]) <= 18 &&
            b.w >= 40 &&
            (headerRowY === null || b.y2 < headerRowY - 3)
        )
      : [];

    for (let rIdx = 0; rIdx < nameBoxes.length; rIdx++) {
      const nb = nameBoxes[rIdx];
      // Strict cy containment inside nb [y1, y2] so no adjacent row leaks!
      const nameItems = rawItems.filter(
        (it) =>
          it.x >= nb.x1 - 2 &&
          it.x <= nb.x2 + 2 &&
          it.cy >= nb.y1 &&
          it.cy <= nb.y2
      );
      if (nameItems.length === 0) continue;

      const nameLines = mergeOrdinalSuperscripts(nameItems);
      const { name, address } = splitNameAndAddressLines(nameLines);
      if (!name || /^(Name\s*(&|and|of)|List of Registered)/i.test(name)) continue;

      // Match Contact Box overlapping nb vertically
      let matchedContactBox = null;
      let bestOverlap = 0;
      for (const cb of contactBoxes) {
        const ov = getOverlapY(nb.y1 - 1, nb.y2 + 1, cb.y1, cb.y2);
        if (ov > bestOverlap) {
          bestOverlap = ov;
          matchedContactBox = cb;
        }
      }

      const contactBandY1 = matchedContactBox ? matchedContactBox.y1 : nb.y1 - 4;
      const contactBandY2 = matchedContactBox ? matchedContactBox.y2 : nb.y2 + 4;
      const contactX1 = matchedContactBox ? matchedContactBox.x1 - 2 : pageCols.contactRange[0] - 4;
      const contactX2 = matchedContactBox ? matchedContactBox.x2 + 2 : pageCols.contactRange[1] + 4;

      const contactItems = rawItems.filter(
        (it) =>
          it.x >= contactX1 &&
          it.x <= contactX2 &&
          it.cy >= contactBandY1 &&
          it.cy <= contactBandY2
      );
      const contactLines = mergeOrdinalSuperscripts(contactItems);
      const contactRawText = contactLines.join('\n');

      // Extract emails first, then phones from remaining text
      const emailCheck = checkEmailWithSuggestions(contactRawText);
      const withoutEmails = contactRawText.replace(EMAIL_FIND_REGEX, ' ');
      const phoneRes = expandAndNormalizePhones(withoutEmails);

      // Fax
      let fax = '';
      if (pageCols.faxRange) {
        const matchedFaxBox = faxBoxes.find((fb) => getOverlapY(nb.y1 - 1, nb.y2 + 1, fb.y1, fb.y2) > 4);
        const fY1 = matchedFaxBox ? matchedFaxBox.y1 : nb.y1 - 3;
        const fY2 = matchedFaxBox ? matchedFaxBox.y2 : nb.y2 + 3;
        const faxItems = rawItems.filter(
          (it) =>
            it.x >= pageCols.faxRange[0] - 6 &&
            it.x <= pageCols.faxRange[1] + 8 &&
            it.cy >= fY1 &&
            it.cy <= fY2
        );
        const faxText = mergeOrdinalSuperscripts(faxItems).join(' ').trim();
        if (faxText && faxText !== '-') {
          const fRes = expandAndNormalizePhones(faxText);
          fax = fRes.phones[0] || '';
        }
      }

      // Index No
      let indexNo = '';
      const matchedIdxBox = indexBoxes.find((ib) => getOverlapY(nb.y1, nb.y2, ib.y1, ib.y2) > 4);
      if (matchedIdxBox) {
        const idxItems = rawItems.filter(
          (it) =>
            it.x >= matchedIdxBox.x1 - 2 &&
            it.x <= matchedIdxBox.x2 + 2 &&
            it.cy >= matchedIdxBox.y1 &&
            it.cy <= matchedIdxBox.y2
        );
        indexNo = idxItems
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str.trim())
          .join('')
          .replace(/^No\.?\s*/i, '')
          .trim();
      }

      // Area (inherits previous area if row is on top of continuation page before next area box)
      if (pageCols.areaRange) {
        const matchedAreaBox = areaBoxes.find(
          (ab) => getOverlapY(nb.y1 + 2, nb.y2 - 2, ab.y1, ab.y2) > 4
        );
        if (matchedAreaBox) {
          const areaItems = rawItems.filter(
            (it) =>
              it.x >= matchedAreaBox.x1 - 2 &&
              it.x <= matchedAreaBox.x2 + 2 &&
              it.cy >= matchedAreaBox.y1 &&
              it.cy <= matchedAreaBox.y2
          );
          const areaStr = mergeOrdinalSuperscripts(areaItems).join(' ').trim();
          const normalized = normalizeAreaName(areaStr);
          if (normalized) currentArea = normalized;
        }
      }

      const rawText = [
        indexNo ? `#${indexNo}` : '',
        currentCategory.code || currentCategory.name,
        currentArea ? `[${currentArea}]` : '',
        name,
        address,
        contactRawText.replace(/\n/g, ' | '),
        fax ? `Fax: ${fax}` : ''
      ]
        .filter(Boolean)
        .join(' — ');

      suppliers.push({
        name,
        address,
        phones: phoneRes.phones,
        contactNumber: phoneRes.phones[0] || '',
        additionalPhones: phoneRes.phones.slice(1),
        foreignPhones: phoneRes.foreignPhones,
        invalidPhones: phoneRes.invalidPhones,
        emails: emailCheck.emails,
        email: emailCheck.emails[0] || '',
        additionalEmails: emailCheck.emails.slice(1),
        emailHasTypo: emailCheck.issues.length > 0,
        emailSuggestions: emailCheck.suggestions,
        fax,
        categories: currentCategory ? [{ code: currentCategory.code, name: currentCategory.name }] : [],
        areas: currentArea ? [currentArea] : [],
        indexNo,
        indexByCategory: currentCategory
          ? [
              {
                categoryCode: currentCategory.code,
                categoryName: currentCategory.name,
                indexNo,
                area: currentArea || ''
              }
            ]
          : [],
        source: 'registration_book_2026',
        rawText
      });
    }
  }

  if (suppliers.length === 0) {
    throw new Error(
      'No supplier rows could be extracted from this PDF. If it is a scanned image PDF, please upload a text-based PDF, Excel, CSV, or Word file.'
    );
  }

  return {
    suppliers,
    warnings,
    detectedCategories: Array.from(detectedCategories.values())
  };
}

function parsePastedText(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Pasted text is empty.');
  }

  const suppliers = [];
  for (const line of lines) {
    // Support tab, pipe, semicolon, or CSV separated rows OR semi-free lines
    let cells = [];
    if (line.includes('\t')) {
      cells = line.split('\t').map((c) => stripFormulaPrefix(c));
    } else if (line.includes('|')) {
      cells = line.split('|').map((c) => stripFormulaPrefix(c));
    } else {
      // Single-line extraction fallback: pull emails + phones, split name/address by comma or semicolon
      const emailRes = checkEmailWithSuggestions(line);
      const noEmail = line.replace(EMAIL_FIND_REGEX, ' ');
      const phoneRes = expandAndNormalizePhones(noEmail);
      const textOnly = noEmail
        .replace(/(?:\+94|0094|0)[\d\s\-()/]{7,13}/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const parts = textOnly.split(/[;,]+/).map((p) => p.trim()).filter(Boolean);
      const name = cleanCompanyName(parts[0] || textOnly);
      const address = cleanAddress(parts.slice(1));
      if (!name) continue;
      suppliers.push({
        name,
        address,
        phones: phoneRes.phones,
        contactNumber: phoneRes.phones[0] || '',
        additionalPhones: phoneRes.phones.slice(1),
        foreignPhones: phoneRes.foreignPhones,
        invalidPhones: phoneRes.invalidPhones,
        emails: emailRes.emails,
        email: emailRes.emails[0] || '',
        additionalEmails: emailRes.emails.slice(1),
        emailHasTypo: emailRes.issues.length > 0,
        emailSuggestions: emailRes.suggestions,
        fax: '',
        categories: [],
        areas: [],
        indexNo: '',
        indexByCategory: [],
        source: 'manual',
        rawText: line
      });
      continue;
    }

    // Tabular pasted row: [name, address?, phone?, email?, fax?, category?, area?]
    const nonEmpty = cells.map((c) => c.trim());
    if (/^(company\s*name|name|supplier)/i.test(nonEmpty[0] || '')) continue;
    const joined = nonEmpty.join(' ');
    const emailRes = checkEmailWithSuggestions(joined);
    const faxCell = nonEmpty[4] || '';
    const faxRes = faxCell && faxCell !== '-' ? expandAndNormalizePhones(faxCell) : { phones: [] };
    const phoneSource = [nonEmpty[2] || '', nonEmpty[1] || ''].join(' ');
    const phoneRes = expandAndNormalizePhones(
      (nonEmpty[2] ? nonEmpty[2] : joined).replace(EMAIL_FIND_REGEX, ' ')
    );
    const name = cleanCompanyName(nonEmpty[0] || '');
    const address = cleanAddress([nonEmpty[1] || '']);
    const categories = (nonEmpty[5] || '')
      .split(/[,;]+/)
      .map((c) => parseCategoryHeader(c))
      .filter(Boolean);
    const areas = (nonEmpty[6] || '')
      .split(/[,;]+/)
      .map((a) => normalizeAreaName(a))
      .filter(Boolean);

    if (!name) continue;
    suppliers.push({
      name,
      address,
      phones: phoneRes.phones,
      contactNumber: phoneRes.phones[0] || '',
      additionalPhones: phoneRes.phones.slice(1),
      foreignPhones: phoneRes.foreignPhones,
      invalidPhones: phoneRes.invalidPhones,
      emails: emailRes.emails,
      email: emailRes.emails[0] || '',
      additionalEmails: emailRes.emails.slice(1),
      emailHasTypo: emailRes.issues.length > 0,
      emailSuggestions: emailRes.suggestions,
      fax: faxRes.phones[0] || '',
      categories,
      areas,
      indexNo: '',
      indexByCategory: [],
      source: 'manual',
      rawText: line
    });
  }

  return { suppliers, warnings: [], detectedCategories: [] };
}

function deduplicateAndEnrichSuppliers(rawSuppliers, existingBidders = []) {
  const byKey = new Map();

  for (const raw of rawSuppliers) {
    const cleanName = cleanCompanyName(raw.name);
    const norm = normalizeSupplierName(cleanName);
    if (!norm) continue;

    // Group by normalized name OR exact email match when normalized name is missing?
    // Actually keep normalized name primary so same company with 2 branches / areas combines properly!
    if (!byKey.has(norm)) {
      byKey.set(norm, {
        ...raw,
        name: cleanName,
        normalizedName: norm,
        address: cleanAddress([raw.address || '']),
        phones: Array.from(new Set([...(raw.phones || []), raw.contactNumber, ...(raw.additionalPhones || [])].filter(Boolean))),
        emails: Array.from(new Set([...(raw.emails || []), raw.email, ...(raw.additionalEmails || [])].filter(Boolean))),
        foreignPhones: [...(raw.foreignPhones || [])],
        invalidPhones: [...(raw.invalidPhones || [])],
        emailSuggestions: [...(raw.emailSuggestions || [])],
        categories: [...(raw.categories || [])],
        areas: [...(raw.areas || [])],
        indexByCategory: [...(raw.indexByCategory || [])]
      });
    } else {
      const existing = byKey.get(norm);
      if (cleanName.length > existing.name.length && cleanName.includes('(')) {
        // Prefer more complete official company name variant e.g. "(Pvt) Ltd" over truncated
        existing.name = cleanName;
      }
      if (!existing.address && raw.address) existing.address = cleanAddress([raw.address]);

      const mergedPhones = Array.from(
        new Set([...existing.phones, ...(raw.phones || []), raw.contactNumber, ...(raw.additionalPhones || [])].filter(Boolean))
      );
      existing.phones = mergedPhones;
      existing.contactNumber = mergedPhones[0] || '';
      existing.additionalPhones = mergedPhones.slice(1);

      const mergedEmails = Array.from(
        new Set([...existing.emails, ...(raw.emails || []), raw.email, ...(raw.additionalEmails || [])].filter(Boolean))
      );
      existing.emails = mergedEmails;
      existing.email = mergedEmails[0] || '';
      existing.additionalEmails = mergedEmails.slice(1);

      if (raw.emailHasTypo) existing.emailHasTypo = true;
      for (const sug of raw.emailSuggestions || []) {
        if (!existing.emailSuggestions.includes(sug)) existing.emailSuggestions.push(sug);
      }

      if (!existing.fax && raw.fax) existing.fax = raw.fax;
      if (!existing.registrationNo && raw.registrationNo) existing.registrationNo = raw.registrationNo;
      if (!existing.notes && raw.notes) existing.notes = raw.notes;

      const catKeys = new Set(existing.categories.map((c) => `${c.code}|${c.name}`));
      for (const c of raw.categories || []) {
        const k = `${c.code}|${c.name}`;
        if (!catKeys.has(k)) {
          catKeys.add(k);
          existing.categories.push(c);
        }
      }

      const areaSet = new Set([...existing.areas, ...(raw.areas || [])]);
      existing.areas = Array.from(areaSet);

      for (const ic of raw.indexByCategory || []) {
        const existsIdx = existing.indexByCategory.some(
          (x) => x.categoryCode === ic.categoryCode && x.categoryName === ic.categoryName && x.area === ic.area
        );
        if (!existsIdx) existing.indexByCategory.push(ic);
      }
    }
  }

  // Ensure derived primary/additional fields match merged arrays
  const dedupedList = Array.from(byKey.values()).map((item) => {
    const phones = item.phones || [];
    const emails = item.emails || [];
    return {
      ...item,
      contactNumber: phones[0] || '',
      additionalPhones: phones.slice(1),
      email: emails[0] || '',
      additionalEmails: emails.slice(1)
    };
  });

  // Fuzzy duplicate scan within parsed rows & against existing DB bidders
  const existingByName = new Map();
  const existingByPhone = new Map();
  const existingByEmail = new Map();

  for (const b of existingBidders) {
    if (b.isActive === false) continue;
    // Never match clean incoming suppliers against leftover broken address/area fragments
    if (isAddressLikeName(b.name)) continue;
    const n = normalizeSupplierName(b.name);
    if (n) existingByName.set(n, b);
    for (const rawP of [b.phone, b.contact, ...(b.phones || []), ...(b.additionalPhones || [])]) {
      const p = normalizeSriLankanPhone(rawP).value;
      if (p) existingByPhone.set(p, b);
    }
    for (const rawE of [b.email, ...(b.emails || []), ...(b.additionalEmails || [])]) {
      if (rawE) existingByEmail.set(String(rawE).toLowerCase().trim(), b);
    }
  }

  const enriched = [];
  let idx = 1;
  for (let i = 0; i < dedupedList.length; i++) {
    const item = dedupedList[i];
    const norm = item.normalizedName;

    let match = existingByName.get(norm) || null;
    if (!match) {
      for (const p of item.phones) {
        if (existingByPhone.has(p)) {
          match = existingByPhone.get(p);
          break;
        }
      }
    }
    if (!match) {
      for (const e of item.emails) {
        if (existingByEmail.has(e.toLowerCase())) {
          match = existingByEmail.get(e.toLowerCase());
          break;
        }
      }
    }

    // Check fuzzy matches without spaces or sharing first significant token (>= 0.88 similarity)
    const isLikelyDuplicateName = (a, b) => {
      const na = normalizeSupplierName(a);
      const nb = normalizeSupplierName(b);
      if (!na || !nb) return false;
      if (na.replace(/\s+/g, '') === nb.replace(/\s+/g, '')) return true;
      const firstA = na.split(' ')[0];
      const firstB = nb.split(' ')[0];
      if (firstA !== firstB && firstA.length <= 3 && firstB.length <= 3) return false;
      return diceSimilarity(a, b) >= 0.88;
    };
    const possibleDuplicates = [];
    for (let j = 0; j < dedupedList.length; j++) {
      if (i === j) continue;
      const other = dedupedList[j];
      if (isLikelyDuplicateName(item.name, other.name)) {
        possibleDuplicates.push(other.name);
      }
    }
    if (!match) {
      for (const b of existingBidders) {
        if (b.isActive === false) continue;
        if (isLikelyDuplicateName(item.name, b.name)) {
          possibleDuplicates.push(`${b.name} (existing)`);
          break;
        }
      }
    }

    const issues = [];
    if (!item.name || item.name.trim().length < 3) issues.push('Missing or short company name');
    if (isAddressLikeName(item.name)) issues.push('Company name looks invalid');
    if (item.phones.length === 0 && item.emails.length === 0) issues.push('Missing phone and email');
    else {
      if (item.emails.length === 0) issues.push('Missing email');
      if (item.phones.length === 0) issues.push('Missing phone');
    }
    if (item.emailHasTypo) issues.push('Check email');
    if (item.foreignPhones && item.foreignPhones.length > 0) issues.push('Foreign phone');
    if (item.invalidPhones && item.invalidPhones.length > 0) issues.push('Invalid phone');
    if (!item.address) issues.push('Missing address');
    if (possibleDuplicates.length > 0) issues.push(`Possible duplicate: ${possibleDuplicates[0]}`);

    enriched.push({
      tempId: `imp-${idx++}`,
      name: item.name,
      normalizedName: norm,
      email: item.email,
      emails: item.emails,
      additionalEmails: item.additionalEmails,
      contactNumber: item.contactNumber,
      phones: item.phones,
      additionalPhones: item.additionalPhones,
      fax: item.fax,
      address: item.address,
      categories: item.categories,
      areas: item.areas,
      registrationNo: item.registrationNo || '',
      indexNo: item.indexNo || '',
      indexByCategory: item.indexByCategory || [],
      notes: item.notes || '',
      source: item.source || 'registration_book_2026',
      emailSuggestions: item.emailSuggestions || [],
      possibleDuplicates,
      rawText: item.rawText || '',
      status: match ? 'exists' : 'new',
      existingId: match ? String(match._id) : undefined,
      existingName: match ? match.name : undefined,
      issues
    });
  }

  return enriched;
}

module.exports = {
  normalizeAreaName,
  normalizeSupplierName,
  diceSimilarity,
  stripFormulaPrefix,
  isEmailLike,
  isPhoneLike,
  isAddressLikeName,
  checkEmailWithSuggestions,
  expandAndNormalizePhones,
  cleanAddress,
  cleanCompanyName,
  parseCategoryHeader,
  parseRegistrationBookPdf,
  parsePastedText,
  deduplicateAndEnrichSuppliers
};
