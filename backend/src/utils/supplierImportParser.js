const XLSX = require('xlsx');
const mammoth = require('mammoth');
const { normalizeSriLankanPhone, splitAndNormalizePhones } = require('./phone');
const {
  normalizeAreaName,
  normalizeSupplierName,
  stripFormulaPrefix,
  checkEmailWithSuggestions,
  expandAndNormalizePhones,
  cleanAddress,
  cleanCompanyName,
  parseCategoryHeader,
  parseRegistrationBookPdf,
  parsePastedText,
  deduplicateAndEnrichSuppliers
} = require('./supplierBookParser');

const EMAIL_REGEX = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

function extractEmails(text) {
  const res = checkEmailWithSuggestions(text);
  return {
    primary: res.emails[0] || '',
    additional: res.emails.slice(1),
    hasTypo: res.issues.length > 0
  };
}

function autoMapHeaders(headers) {
  const map = {};
  headers.forEach((h, idx) => {
    const key = String(h || '').toLowerCase().trim();
    if (!key) return;
    if (!map.name && /(company|supplier|bidder|name)/i.test(key) && !/category/i.test(key)) {
      map.name = idx;
    } else if (!map.secondaryEmail && /(secondary|alt|additional).*e-?mail/i.test(key)) {
      map.secondaryEmail = idx;
    } else if (!map.email && /(e-?mail)/i.test(key)) {
      map.email = idx;
    } else if (!map.fax && /\bfax\b/i.test(key)) {
      map.fax = idx;
    } else if (!map.secondaryPhone && /(secondary|alt|additional).*(contact|phone|tel|mob)/i.test(key)) {
      map.secondaryPhone = idx;
    } else if (!map.contactNumber && /(contact|phone|telephone|mobile|tel)/i.test(key)) {
      map.contactNumber = idx;
    } else if (!map.address && /(address|location)/i.test(key)) {
      map.address = idx;
    } else if (!map.categoryCode && /category\s*code/i.test(key)) {
      map.categoryCode = idx;
    } else if (!map.category && /(category|cat)/i.test(key)) {
      map.category = idx;
    } else if (!map.area && /\barea/i.test(key)) {
      map.area = idx;
    } else if (!map.registrationNo && /(reg|registration)/i.test(key)) {
      map.registrationNo = idx;
    } else if (!map.notes && /(note|remark)/i.test(key)) {
      map.notes = idx;
    }
  });
  return map;
}

function buildRowFromMappedCells(cells, mapping) {
  const get = (field) => {
    const idx = mapping[field];
    if (idx === undefined || idx === null || idx < 0) return '';
    return stripFormulaPrefix(cells[idx] ?? '');
  };

  const name = cleanCompanyName(get('name'));
  const rawContact = get('contactNumber');
  const rawSecPhone = get('secondaryPhone');
  const rawFax = get('fax');
  const rawEmail = get('email');
  const rawSecEmail = get('secondaryEmail');
  const address = cleanAddress([get('address')]);
  const catCodeRaw = get('categoryCode');
  const catRaw = get('category');
  const areaRaw = get('area');
  const registrationNo = get('registrationNo');
  const notes = get('notes');

  if (!name && !rawEmail && !rawContact) return null;

  const phoneRes = expandAndNormalizePhones([rawContact, rawSecPhone].filter(Boolean).join('\n'));
  const faxRes = rawFax && rawFax !== '-' ? expandAndNormalizePhones(rawFax) : { phones: [] };
  const emailCheck = checkEmailWithSuggestions([rawEmail, rawSecEmail].filter(Boolean).join(', '));

  const categories = [];
  if (catCodeRaw && catRaw) {
    const codes = catCodeRaw.split(/[;,]+/).map((s) => s.trim()).filter(Boolean);
    const names = catRaw.split(/[;]+/).map((s) => s.trim()).filter(Boolean);
    codes.forEach((c, idx) => {
      categories.push({ code: c.toUpperCase(), name: names[idx] || names[0] || c });
    });
  } else if (catRaw) {
    catRaw.split(/[;]+/).forEach((c) => {
      const parsed = parseCategoryHeader(c);
      if (parsed) categories.push(parsed);
    });
  } else if (catCodeRaw) {
    catCodeRaw.split(/[;,]+/).forEach((c) => {
      const trimmed = c.trim();
      if (trimmed) categories.push({ code: trimmed.toUpperCase(), name: trimmed.toUpperCase() });
    });
  }

  const areas = areaRaw
    ? areaRaw.split(/[,;]+/).map((a) => normalizeAreaName(a)).filter(Boolean)
    : [];

  return {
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
    fax: faxRes.phones[0] || '',
    categories,
    areas,
    registrationNo,
    notes,
    indexNo: '',
    indexByCategory: [],
    source: 'excel',
    rawText: [name, address, rawContact, rawEmail, catRaw].filter(Boolean).join(' | ')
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

  const detectedColumns = rows[headerIdx].map((c) => stripFormulaPrefix(c));
  const mapping =
    columnMapping && Object.keys(columnMapping).length > 0
      ? columnMapping
      : autoMapHeaders(detectedColumns);

  const suppliers = [];
  const catSet = new Map();
  for (let i = headerIdx + 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || row.every((c) => String(c || '').trim() === '')) continue;
    const item = buildRowFromMappedCells(row, mapping);
    if (item) {
      suppliers.push(item);
      for (const c of item.categories || []) {
        catSet.set(`${c.code}|${c.name}`, c);
      }
    }
  }

  return {
    sheets,
    selectedSheet: targetSheet,
    detectedColumns,
    columnMapping: mapping,
    suppliers,
    warnings: [],
    detectedCategories: Array.from(catSet.values())
  };
}

async function parseDocx(buffer, { columnMapping } = {}) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const tableMatches = html.match(/<table[\s\S]*?<\/table>/gi) || [];

  if (tableMatches.length === 0) {
    const { value: rawText } = await mammoth.extractRawText({ buffer });
    const pasted = parsePastedText(rawText);
    return {
      detectedColumns: [],
      columnMapping: {},
      suppliers: pasted.suppliers.map((s) => ({ ...s, source: 'excel' })),
      warnings: pasted.warnings,
      detectedCategories: []
    };
  }

  const suppliers = [];
  let firstHeaders = [];
  let firstMapping = {};

  for (const tableHtml of tableMatches) {
    const trMatches = tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const tableRows = trMatches.map((tr) => {
      const cellMatches = tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || [];
      return cellMatches.map((c) =>
        stripFormulaPrefix(c.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim())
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
    warnings: [],
    detectedCategories: []
  };
}

async function parsePdf(buffer) {
  return parseRegistrationBookPdf(buffer);
}

module.exports = {
  normalizeSupplierName,
  extractEmails,
  parseExcelOrCsv,
  parseDocx,
  parsePdf,
  parsePastedText,
  deduplicateAndEnrichSuppliers,
  EMAIL_REGEX
};
