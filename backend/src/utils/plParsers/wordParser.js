const mammoth = require('mammoth');
const { detectHeaderMapping, normalizeTabularRows } = require('./common');
const { parseCatalogLines } = require('../plCatalogParser');

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTablesFromHtml(html) {
  const tables = [];
  const tableRegex = /<table[\s\S]*?<\/table>/gi;
  const rowRegex = /<tr[\s\S]*?<\/tr>/gi;
  const cellRegex = /<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi;

  const tableMatches = html.match(tableRegex) || [];
  for (const tableHtml of tableMatches) {
    const matrix = [];
    const rowMatches = tableHtml.match(rowRegex) || [];
    for (const rowHtml of rowMatches) {
      const cells = [];
      let cellMatch;
      cellRegex.lastIndex = 0;
      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        cells.push(decodeHtmlEntities(cellMatch[1]));
      }
      if (cells.length > 0) {
        matrix.push(cells);
      }
    }
    if (matrix.length > 0) {
      tables.push(matrix);
    }
  }
  return tables;
}

/**
 * Parse .docx buffer into normalized PL Code rows.
 * @param {Buffer} buffer
 */
async function parseWordBuffer(buffer) {
  const { value: html } = await mammoth.convertToHtml({ buffer });
  const tables = extractTablesFromHtml(html || '');

  const allRawRows = [];
  for (const matrix of tables) {
    const mapping = detectHeaderMapping(matrix);
    const startRow = mapping ? mapping.headerRowIndex + 1 : 0;
    const codeCol = mapping ? mapping.codeCol : 0;
    const descCol = mapping ? mapping.descCol : 1;
    const unitCol = mapping ? mapping.unitCol : 2;
    const priceCol = mapping ? mapping.priceCol : 3;

    for (let i = startRow; i < matrix.length; i++) {
      const row = matrix[i] || [];
      allRawRows.push({
        rawCode: row[codeCol],
        description: descCol >= 0 ? row[descCol] : '',
        unit: unitCol >= 0 ? row[unitCol] : '',
        price: priceCol >= 0 ? row[priceCol] : '',
      });
    }
  }

  if (allRawRows.length > 0) {
    const result = normalizeTabularRows(allRawRows);
    if (result.rows.length > 0) {
      return result;
    }
  }

  // Fallback: extract raw text and try 3-line PDF pattern
  const { value: rawText } = await mammoth.extractRawText({ buffer });
  const lines = String(rawText || '').split(/\r?\n/);
  const textResult = parseCatalogLines(lines);
  if (textResult.rows.length < 1) {
    const err = new Error('No PL codes found in this file, check the format or use the template');
    err.statusCode = 400;
    throw err;
  }
  return textResult;
}

module.exports = { parseWordBuffer };
