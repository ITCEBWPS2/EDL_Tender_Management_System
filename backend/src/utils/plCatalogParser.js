const ROW_START_REGEX = /^\s*([A-Z])\s(\d{2})\s(\d{2})\s(\d+)\s+.*?([\d,]+\.\d{2})\s*$/;

const KNOWN_UNITS = [
  'No.',
  'Nos.',
  'Nos',
  'Pair',
  'Pairs',
  'Set',
  'Sets',
  'Roll',
  'Rolls',
  'Litre',
  'Litres',
  'Ltr',
  'Pcs',
  'Box',
  'Pack',
  'Drum',
  'Sheet',
  'Length',
  'Each',
  'Unit',
  'Bag',
  'Can',
  'Tin',
  'Bottle',
  'Coil',
  'Bundle',
  'kg',
  'm',
];

const UNIT_REGEX = new RegExp(
  `^(.*?)\\s+(${KNOWN_UNITS.map((u) => u.replace(/\./g, '\\.')).join('|')})$`,
  'i'
);

const HEADER_PATTERNS = [
  /price list of materials/i,
  /catalogue and price list/i,
  /^\s*code\s+description/i,
  /^\s*pl\s*code\s+/i,
  /^\s*page\s+\d+/i,
];

function isHeaderLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return true;
  return HEADER_PATTERNS.some((re) => re.test(trimmed));
}

function splitDescriptionAndUnit(rawLine) {
  const collapsed = String(rawLine || '').replace(/\s+/g, ' ').trim();
  if (!collapsed) {
    return { description: '', unit: '' };
  }
  const match = collapsed.match(UNIT_REGEX);
  if (match) {
    const matchedUnit = KNOWN_UNITS.find(
      (u) => u.toLowerCase() === match[2].toLowerCase()
    ) || match[2];
    return {
      description: match[1].trim(),
      unit: matchedUnit,
    };
  }
  return { description: collapsed, unit: '' };
}

function looksGarbled(text) {
  if (!text) return true;
  if (text.includes(';')) return true;
  // Non-ASCII characters indicate non-Unicode Sinhala/Tamil font glyphs
  if (/[^\x20-\x7E]/.test(text)) return true;
  return false;
}

/**
 * Parse reconstructed text lines from the Price List of Materials PDF.
 * @param {string[]} lines
 * @returns {{ rows: Array<object>, skipped: number, duplicateCount: number }}
 */
function parseCatalogLines(lines) {
  const byCode = new Map();
  let skipped = 0;
  let duplicateCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isHeaderLine(line)) continue;

    const match = line.match(ROW_START_REGEX);
    if (!match) continue;

    const [, letter, d1, d2, d3, priceStr] = match;
    const plCode = `${letter}${d1}${d2}${d3}`.toUpperCase();
    const plCodeDisplay = `${letter} ${d1} ${d2} ${d3}`;
    const price = Number.parseFloat(priceStr.replace(/,/g, ''));

    // Line 2 is Tamil garbled description (ignore), Line 3 is English description + unit
    let englishLine = '';
    if (i + 2 < lines.length) {
      const candidate = lines[i + 2];
      if (!ROW_START_REGEX.test(candidate) && !isHeaderLine(candidate)) {
        englishLine = candidate;
      }
    }

    const { description, unit } = splitDescriptionAndUnit(englishLine);
    let warning = '';
    if (looksGarbled(description)) {
      warning = 'Warning: description needs review';
    }

    if (byCode.has(plCode)) {
      duplicateCount += 1;
      warning = warning
        ? `${warning}; Duplicate PL code in PDF (kept latest)`
        : 'Warning: duplicate PL code in PDF (kept latest)';
    }

    if (Number.isNaN(price)) {
      skipped += 1;
      continue;
    }

    byCode.set(plCode, {
      plCode,
      plCodeDisplay,
      category: letter.toUpperCase(),
      description: description || englishLine.trim() || plCodeDisplay,
      unit,
      price,
      warning,
    });
  }

  return {
    rows: Array.from(byCode.values()),
    skipped,
    duplicateCount,
  };
}

/**
 * Extract text lines from a PDF buffer using pdfjs-dist with y-position line reconstruction.
 * @param {Buffer|Uint8Array} pdfBuffer
 * @returns {Promise<string[]>}
 */
async function extractLinesFromPdfBuffer(pdfBuffer) {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // Always copy into a plain Uint8Array (Buffer is a Uint8Array subclass that pdfjs-dist rejects)
  const data = new Uint8Array(pdfBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;

  const allLines = [];
  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      try {
        const textContent = await page.getTextContent();
        const rowsByY = [];

        for (const item of textContent.items) {
          if (!item.str || !item.str.trim()) continue;
          const x = item.transform[4];
          const y = item.transform[5];

          let row = rowsByY.find((r) => Math.abs(r.y - y) <= 3);
          if (!row) {
            row = { y, items: [] };
            rowsByY.push(row);
          }
          row.items.push({ x, str: item.str });
        }

        rowsByY.sort((a, b) => b.y - a.y);
        for (const row of rowsByY) {
          row.items.sort((a, b) => a.x - b.x);
          const lineText = row.items.map((it) => it.str).join(' ');
          allLines.push(lineText);
        }
      } finally {
        if (typeof page.cleanup === 'function') {
          page.cleanup();
        }
      }
    }
  } finally {
    if (typeof pdf.destroy === 'function') {
      await pdf.destroy();
    } else if (typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy();
    }
  }

  return allLines;
}

/**
 * Parse a Price List of Materials PDF buffer.
 * @param {Buffer|Uint8Array} pdfBuffer
 * @param {{ minRows?: number }} options
 */
async function parseCatalogPdf(pdfBuffer, options = {}) {
  const minRows = options.minRows ?? 50;
  const lines = await extractLinesFromPdfBuffer(pdfBuffer);
  const result = parseCatalogLines(lines);

  if (result.rows.length < minRows) {
    const err = new Error('This PDF does not look like the Price List of Materials');
    err.statusCode = 400;
    throw err;
  }

  return result;
}

module.exports = {
  ROW_START_REGEX,
  splitDescriptionAndUnit,
  looksGarbled,
  parseCatalogLines,
  extractLinesFromPdfBuffer,
  parseCatalogPdf,
};
