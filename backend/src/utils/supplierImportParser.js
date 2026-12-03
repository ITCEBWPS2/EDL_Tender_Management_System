const XLSX = require('xlsx');
const mammoth = require('mammoth');
const { normalizeSriLankanPhone, splitAndNormalizePhones } = require('./phone');

const EMAIL_REGEX = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

function normalizeSupplierName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\(pvt\)/gi, '')
    .replace(/\b(pvt|ltd|limited|plc|inc|co)\b/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractEmails(text) {
  if (!text) return { primary: '', additional: [], hasTypo: false };
  const rawMatches = String(text).toLowerCase().match(EMAIL_REGEX) || [];
  const unique = [];
  const seen = new Set();
  for (const m of rawMatches) {
    const clean = m.trim();
    if (!seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
  }
  const hasTypo =
    /\b\w+@(gmailcom|yahoocom|hotmailcom)\b/i.test(String(text)) ||
    unique.some((e) => !/\.[a-z]{2,}$/i.test(e));
  return {
    primary: unique[0] || '',
    additional: unique.slice(1),
    hasTypo
  };
}

function cleanAddress(lines) {
  return lines
    .map((l) => String(l || '').trim().replace(/[,.\s]+$/, ''))
    .filter(Boolean)
    .join(', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCategoryLabel(raw) {
  const str = String(raw || '').trim();
  if (!str) return null;
  const codeMatch = str.match(/\(([A-Za-z]-?\d+)\)/);
  const code = codeMatch ? codeMatch[1].toUpperCase() : '';
  const name = str
    .replace(/^Category\s*[-:]?\s*/i, '')
    .replace(/\([A-Za-z]-?\d+\)\s*[-:]?\s*/, '')
    .trim();
  return { code, name: name || str };
}

function autoMapHeaders(headers) {
  const map = {};
  headers.forEach((h, idx) => {
    const key = String(h || '').toLowerCase().trim();
    if (!key) return;
    if (!map.name && /(company|supplier|bidder|name)/i.test(key) && !/category/i.test(key)) {
      map.name = idx;
    } else if (!map.email && /(e-?mail)/i.test(key)) {
      map.email = idx;
    } else if (!map.fax && /\bfax\b/i.test(key)) {
      map.fax = idx;
    } else if (!map.contactNumber && /(contact|phone|telephone|mobile|tel)/i.test(key)) {
      map.contactNumber = idx;
    } else if (!map.address && /(address|location)/i.test(key)) {
      map.address = idx;
    } else if (!map.category && /(category|cat)/i.test(key)) {
      map.category = idx;
    } else if (!map.area && /\barea\b/i.test(key)) {
      map.area = idx;
    }
  });
  return map;
}

function buildRowFromMappedCells(cells, mapping) {
  const get = (field) => {
    const idx = mapping[field];
    return idx !== undefined && idx !== null && idx >= 0 ? String(cells[idx] ?? '').trim() : '';
  };

  const name = get('name');
  if (!name) return null;

  const rawContact = get('contactNumber');
  const rawFax = get('fax');
  const rawEmail = get('email');
  const address = cleanAddress([get('address')]);
  const catRaw = get('category');
  const areaRaw = get('area');

  const phoneRes = splitAndNormalizePhones(rawContact);
  const faxRes = rawFax && rawFax !== '-' ? normalizeSriLankanPhone(rawFax) : { value: '', status: 'empty', note: '' };
  const emailRes = extractEmails(rawEmail);

  const categories = catRaw
    ? catRaw.split(/[,;]+/).map((c) => parseCategoryLabel(c)).filter(Boolean)
    : [];
  const areas = areaRaw
    ? areaRaw.split(/[,;]+/).map((a) => a.trim()).filter(Boolean)
    : [];

  return {
    name,
    address,
    contactNumber: phoneRes.valid[0] || (phoneRes.foreign[0]?.value || ''),
    additionalPhones: phoneRes.valid.slice(1),
    foreignPhones: phoneRes.foreign,
    invalidPhones: phoneRes.invalid,
    email: emailRes.primary,
    additionalEmails: emailRes.additional,
    emailHasTypo: emailRes.hasTypo,
    fax: faxRes.status === 'valid' || faxRes.status === 'foreign' ? faxRes.value : '',
    faxStatus: faxRes.status,
    categories,
    areas
  };
}

function parseExcelOrCsv(buffer, { sheetName, columnMapping } = {}) {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheets = wb.SheetNames || [];
  if (sheets.length === 0) {
    throw new Error('The uploaded spreadsheet contains no sheets.');
  }

  let targetSheet = sheetName && sheets.includes(sheetName) ? sheetName : null;
  if (!targetSheet) {
    targetSheet =
      sheets.find((s) => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[s], { header: 1, defval: '' });
        return rows.some((r) => r.some((c) => String(c || '').trim() !== ''));
      }) || sheets[0];
  }

  const rows = XLSX.utils.sheet_to_json(wb.Sheets[targetSheet], { header: 1, defval: '' });
  const headerIdx = rows.findIndex((r) => r.filter((c) => String(c || '').trim() !== '').length >= 2);
  if (headerIdx === -1) {
    throw new Error('No header row or supplier data found in the selected sheet.');
  }

  const detectedColumns = rows[headerIdx].map((c) => String(c || '').trim());
  const mapping = columnMapping && Object.keys(columnMapping).length > 0
    ? columnMapping
    : autoMapHeaders(detectedColumns);

  const suppliers = [];
  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || row.every((c) => String(c || '').trim() === '')) continue;
    const item = buildRowFromMappedCells(row, mapping);
    if (item) suppliers.push(item);
  }

  return {
    sheets,
    selectedSheet: targetSheet,
    detectedColumns,
    columnMapping: mapping,
    suppliers,
    warnings: []
  };
}

async function parseDocx(buffer, { columnMapping } = {}) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi) || [];

  if (tableMatches.length === 0) {
    const { value: rawText } = await mammoth.extractRawText({ buffer });
    const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) {
      throw new Error('The uploaded Word document appears to be empty.');
    }
    const suppliers = [];
    let current = null;
    for (const line of lines) {
      const idxMatch = line.match(/^(\d{1,3})\s+(.+)/);
      if (idxMatch) {
        if (current) suppliers.push(current);
        current = {
          name: idxMatch[2].trim(),
          address: '',
          contactNumber: '',
          additionalPhones: [],
          foreignPhones: [],
          invalidPhones: [],
          email: '',
          additionalEmails: [],
          emailHasTypo: false,
          fax: '',
          faxStatus: 'empty',
          categories: [],
          areas: []
        };
      } else if (current) {
        const emailRes = extractEmails(line);
        if (emailRes.primary && !current.email) {
          current.email = emailRes.primary;
          current.additionalEmails.push(...emailRes.additional);
        } else {
          const phoneRes = splitAndNormalizePhones(line);
          if (phoneRes.valid.length > 0 && !current.contactNumber) {
            current.contactNumber = phoneRes.valid[0];
            current.additionalPhones.push(...phoneRes.valid.slice(1));
          } else {
            current.address = cleanAddress([current.address, line]);
          }
        }
      }
    }
    if (current) suppliers.push(current);
    return { detectedColumns: [], columnMapping: {}, suppliers, warnings: [] };
  }

  const suppliers = [];
  let firstHeaders = [];
  let firstMapping = {};

  for (const tableHtml of tableMatches) {
    const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const tableRows = trMatches.map((tr) => {
      const cellMatches = tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || [];
      return cellMatches.map((c) =>
        c.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
      );
    });
    if (tableRows.length < 2) continue;

    const headers = tableRows[0];
    const mapping =
      columnMapping && Object.keys(columnMapping).length > 0
        ? columnMapping
        : autoMapHeaders(headers);

    if (firstHeaders.length === 0) {
      firstHeaders = headers;
      firstMapping = mapping;
    }

    for (let i = 1; i < tableRows.length; i += 1) {
      const item = buildRowFromMappedCells(tableRows[i], mapping);
      if (item) suppliers.push(item);
    }
  }

  return {
    detectedColumns: firstHeaders,
    columnMapping: firstMapping,
    suppliers,
    warnings: []
  };
}

function isAddressLikeName(name) {
  const s = String(name || '').trim();
  if (!s) return true;
  if (/^\d{1,3}$/.test(s)) return true;
  if (/^[\d\W]+$/.test(s)) return true;
  if (/^(\d+|No\.?\s|P\.?O\.?\s)/i.test(s)) return true;
  if ((s.match(/,/g) || []).length >= 2) return true;
  if (/\b(road|rd|lane|mw|mawatha|street|junction|colombo\s*\d+)\b/i.test(s) && /,/.test(s)) {
    return true;
  }
  return false;
}

function isWrappedCompanyNameLine(line) {
  const s = String(line || '').trim();
  if (!s) return false;
  if (/^(\d+|No\.?\s|P\.?O\.?\s)/i.test(s)) return false;
  if (/\b(road|rd|lane|mw|mawatha|street|junction)\b/i.test(s) && /,/.test(s)) return false;
  return true;
}

async function parsePdf(buffer) {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdfDoc = await loadingTask.promise;

  if (!pdfDoc || pdfDoc.numPages === 0) {
    throw new Error('The uploaded PDF has no readable pages.');
  }

  const suppliers = [];
  const warnings = [];
  const sectionCounts = new Map();
  let currentCategory = null;
  let currentArea = '';

  // Persistent column boundaries across continuation pages
  let cols = {
    mode: 'standard', // 'standard' | 'area'
    nameX: 90,
    contactX: 300,
    faxX: 470
  };

  const AREA_NAMES = ["Sri J'Pura", 'Homagama', 'Horana', 'Bandaragama', 'Avissawella'];

  for (let p = 1; p <= pdfDoc.numPages; p += 1) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const items = (content.items || [])
      .filter((it) => it.str && it.str.trim() !== '')
      .map((it) => ({
        str: it.str.trim(),
        x: Math.round(it.transform[4]),
        y: Math.round(it.transform[5]),
        width: Math.round(it.width || 0)
      }));

    if (items.length === 0) continue;

    // Group items by Y coordinate (<= 3 pt tolerance), sorted top-to-bottom then left-to-right
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const item of items) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last.y - item.y) <= 3) {
        last.items.push(item);
      } else {
        lines.push({ y: item.y, items: [item] });
      }
    }

    let currentRow = null;
    const flushRow = () => {
      if (!currentRow || !currentRow.nameLines.length) return;
      let name = currentRow.nameLines[0];
      let addrStartIdx = 1;
      if (currentRow.nameLines.length > 1 && isWrappedCompanyNameLine(currentRow.nameLines[1])) {
        name = `${name} ${currentRow.nameLines[1]}`.replace(/\s+/g, ' ').trim();
        addrStartIdx = 2;
      }
      const address = cleanAddress(currentRow.nameLines.slice(addrStartIdx));
      const contactText = currentRow.contactLines.join('\n');
      const faxText = currentRow.faxLines.join(' ');

      const emailRes = extractEmails(contactText);
      const phoneTextWithoutEmails = contactText.replace(EMAIL_REGEX, ' ');
      const phoneRes = splitAndNormalizePhones(phoneTextWithoutEmails);
      const faxRes =
        faxText && faxText !== '-'
          ? normalizeSriLankanPhone(faxText)
          : { value: '', status: 'empty', note: '' };

      const catKey = currentCategory
        ? `${currentCategory.code ? currentCategory.code + ' ' : ''}${currentCategory.name}`
        : 'Uncategorized';
      sectionCounts.set(catKey, (sectionCounts.get(catKey) || 0) + 1);

      suppliers.push({
        name,
        address,
        contactNumber: phoneRes.valid[0] || (phoneRes.foreign[0]?.value || ''),
        additionalPhones: phoneRes.valid.slice(1),
        foreignPhones: phoneRes.foreign,
        invalidPhones: phoneRes.invalid,
        email: emailRes.primary,
        additionalEmails: emailRes.additional,
        emailHasTypo: emailRes.hasTypo,
        fax: faxRes.status === 'valid' || faxRes.status === 'foreign' ? faxRes.value : '',
        faxStatus: faxRes.status,
        categories: currentCategory ? [currentCategory] : [],
        areas: currentArea ? [currentArea] : []
      });
      currentRow = null;
    };

    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      const fullText = line.items.map((i) => i.str).join(' ').trim();

      // Ignore standalone page numbers
      if (/^\d{1,3}$/.test(fullText) && line.y > 740) continue;

      // Category heading
      if (/^Category\s*[-:]/i.test(fullText)) {
        flushRow();
        currentCategory = parseCategoryLabel(fullText);
        currentArea = '';
        continue;
      }

      // Detect table header row and update column boundaries
      if (/^(Index\s*No|Name\s*&\s*Address|Name\s+of\s+the\s+Company|Area\b)/i.test(fullText)) {
        const nameHdr = line.items.find((i) => /Name/i.test(i.str));
        const contactHdr = line.items.find((i) => /(Contact|Telephone)/i.test(i.str));
        const faxHdr = line.items.find((i) => /Fax/i.test(i.str));
        const isAreaHdr = /^Area\b/i.test(fullText);
        cols = {
          mode: isAreaHdr ? 'area' : 'standard',
          nameX: nameHdr ? nameHdr.x - 5 : cols.nameX,
          contactX: contactHdr ? contactHdr.x - 5 : cols.contactX,
          faxX: faxHdr ? faxHdr.x - 5 : (isAreaHdr ? 9999 : cols.faxX)
        };
        continue;
      }

      // Area detection for Service Connections / Way leave / Disconnection
      const matchedArea = AREA_NAMES.find((a) =>
        fullText.toLowerCase().startsWith(a.toLowerCase())
      );
      if (matchedArea) {
        currentArea = matchedArea;
      }

      const firstItem = line.items[0];
      const isIndexStart =
        cols.mode === 'standard' &&
        /^0?\d{1,3}$/.test(firstItem.str) &&
        firstItem.x < cols.nameX;

      if (isIndexStart) {
        flushRow();
        currentRow = { nameLines: [], contactLines: [], faxLines: [] };
        for (let idx = 1; idx < line.items.length; idx += 1) {
          const it = line.items[idx];
          if (it.x < cols.contactX) currentRow.nameLines.push(it.str);
          else if (it.x < cols.faxX) currentRow.contactLines.push(it.str);
          else currentRow.faxLines.push(it.str);
        }
      } else if (cols.mode === 'area') {
        const nameItems = line.items.filter((it) => it.x >= cols.nameX && it.x < cols.contactX);
        const contactItems = line.items.filter((it) => it.x >= cols.contactX);
        const nameText = nameItems.map((i) => i.str).join(' ').trim();
        const startsNewBlock =
          nameText &&
          !isAddressLikeName(nameText) &&
          (!currentRow || currentRow.contactLines.length > 0);
        if (startsNewBlock) {
          flushRow();
          currentRow = { nameLines: [], contactLines: [], faxLines: [] };
        }
        if (currentRow) {
          if (nameText) currentRow.nameLines.push(nameText);
          if (contactItems.length) currentRow.contactLines.push(contactItems.map((i) => i.str).join(' '));
        }
      } else if (currentRow) {
        const nameText = line.items.filter((it) => it.x >= cols.nameX && it.x < cols.contactX).map((i) => i.str).join(' ').trim();
        const contactText = line.items.filter((it) => it.x >= cols.contactX && it.x < cols.faxX).map((i) => i.str).join(' ').trim();
        const faxText = line.items.filter((it) => it.x >= cols.faxX).map((i) => i.str).join(' ').trim();
        if (nameText) currentRow.nameLines.push(nameText);
        if (contactText) currentRow.contactLines.push(contactText);
        if (faxText) currentRow.faxLines.push(faxText);
      }
    }
    flushRow();
  }

  if (suppliers.length === 0) {
    throw new Error(
      'No supplier rows could be extracted from this PDF. If it is a scanned image PDF, please upload a text-based PDF, Excel, CSV, or Word file.'
    );
  }

  for (const [sec, count] of sectionCounts.entries()) {
    warnings.push(`Section "${sec}": ${count} row(s) found`);
  }

  return { suppliers, warnings };
}

function deduplicateAndEnrichSuppliers(rawSuppliers, existingBidders = [], existingCategories = []) {
  const byNormName = new Map();

  for (const raw of rawSuppliers) {
    const norm = normalizeSupplierName(raw.name);
    if (!norm) continue;

    if (!byNormName.has(norm)) {
      byNormName.set(norm, {
        ...raw,
        additionalPhones: [...(raw.additionalPhones || [])],
        additionalEmails: [...(raw.additionalEmails || [])],
        foreignPhones: [...(raw.foreignPhones || [])],
        invalidPhones: [...(raw.invalidPhones || [])],
        categories: [...(raw.categories || [])],
        areas: [...(raw.areas || [])]
      });
    } else {
      const existing = byNormName.get(norm);
      if (!existing.address && raw.address) existing.address = raw.address;

      // Merge phones
      const allPhones = new Set(
        [existing.contactNumber, ...existing.additionalPhones, raw.contactNumber, ...(raw.additionalPhones || [])].filter(Boolean)
      );
      const phoneArr = Array.from(allPhones);
      existing.contactNumber = phoneArr[0] || '';
      existing.additionalPhones = phoneArr.slice(1);

      // Merge emails
      const allEmails = new Set(
        [existing.email, ...existing.additionalEmails, raw.email, ...(raw.additionalEmails || [])].filter(Boolean)
      );
      const emailArr = Array.from(allEmails);
      existing.email = emailArr[0] || '';
      existing.additionalEmails = emailArr.slice(1);

      if (!existing.fax && raw.fax) existing.fax = raw.fax;

      // Merge categories
      const catKeys = new Set(existing.categories.map((c) => `${c.code}|${c.name}`));
      for (const c of raw.categories || []) {
        const k = `${c.code}|${c.name}`;
        if (!catKeys.has(k)) {
          catKeys.add(k);
          existing.categories.push(c);
        }
      }

      // Merge areas
      const areaSet = new Set([...existing.areas, ...(raw.areas || [])]);
      existing.areas = Array.from(areaSet);
    }
  }

  // Build lookup maps for existing DB bidders
  const existingByName = new Map();
  const existingByPhone = new Map();
  const existingByEmail = new Map();

  for (const b of existingBidders) {
    const n = normalizeSupplierName(b.name);
    if (n) existingByName.set(n, b);
    const p = normalizeSriLankanPhone(b.phone || b.contact).value;
    if (p) existingByPhone.set(p, b);
    if (b.email) existingByEmail.set(String(b.email).toLowerCase().trim(), b);
  }

  const enriched = [];
  let idx = 1;
  for (const item of byNormName.values()) {
    const norm = normalizeSupplierName(item.name);
    const match =
      existingByName.get(norm) ||
      (item.contactNumber ? existingByPhone.get(item.contactNumber) : null) ||
      (item.email ? existingByEmail.get(item.email.toLowerCase()) : null);

    const issues = [];
    if (item.name.trim().length < 3) issues.push('Name too short');
    if (isAddressLikeName(item.name)) issues.push('Name looks like number or address');
    if (!item.email) issues.push('Missing email');
    if (item.emailHasTypo) issues.push('Check email');
    if (!item.contactNumber) issues.push('Missing phone');
    if (item.foreignPhones && item.foreignPhones.length > 0) issues.push('Foreign phone');
    if (item.invalidPhones && item.invalidPhones.length > 0) issues.push('Invalid phone');
    if (!item.address) issues.push('Missing address');

    enriched.push({
      tempId: `imp-${idx++}`,
      name: item.name,
      email: item.email,
      contactNumber: item.contactNumber,
      address: item.address,
      additionalPhones: item.additionalPhones,
      additionalEmails: item.additionalEmails,
      fax: item.fax,
      categories: item.categories,
      areas: item.areas,
      status: match ? 'exists' : 'new',
      existingId: match ? String(match._id) : undefined,
      issues
    });
  }

  return enriched;
}

module.exports = {
  normalizeSupplierName,
  extractEmails,
  parseExcelOrCsv,
  parseDocx,
  parsePdf,
  deduplicateAndEnrichSuppliers
};
