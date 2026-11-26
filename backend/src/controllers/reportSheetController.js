const crypto = require('crypto');
const XLSX = require('xlsx');
const ExcelJS = require('exceljs');
const ReportSheet = require('../models/ReportSheet');
const { POLES_REPORT_COLUMNS } = require('../config/polesReportColumns');
const { MATERIALS_REPORT_COLUMNS } = require('../config/materialsReportColumns');
const { SERVICES_REPORT_COLUMNS } = require('../config/servicesReportColumns');
const { normalizeRole } = require('../config/roles');

const getColumnsForType = (type) => {
  if (type === 'poles') return POLES_REPORT_COLUMNS;
  if (type === 'materials') return MATERIALS_REPORT_COLUMNS;
  if (type === 'services') return SERVICES_REPORT_COLUMNS;
  return [];
};

const getTitleForType = (type) => {
  if (type === 'poles') return 'Poles';
  if (type === 'materials') return 'Materials';
  if (type === 'services') return 'Services';
  return 'Report';
};

// Ensure Clerk 2 or Admin
const checkClerk2OrAdmin = (req) => {
  const role = normalizeRole(req.user?.role);
  return role === 'clerk2' || role === 'admin' || role === 'super_admin';
};

// Date normalization helper: returns DD.MM.YYYY string
const parseAndFormatDate = (val) => {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const d = String(val.getDate()).padStart(2, '0');
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const y = val.getFullYear();
    return `${d}.${m}.${y}`;
  }
  if (typeof val === 'number') {
    // Excel serial date code
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const d = String(parsed.d).padStart(2, '0');
      const m = String(parsed.m).padStart(2, '0');
      const y = parsed.y;
      return `${d}.${m}.${y}`;
    }
    return String(val);
  }
  const str = String(val).trim();
  if (!str) return '';

  // Match DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY
  const dmMatch = str.match(/^(\d{1,2})[\.\/\-](\d{1,2})[\.\/\-](\d{4})$/);
  if (dmMatch) {
    const d = dmMatch[1].padStart(2, '0');
    const m = dmMatch[2].padStart(2, '0');
    const y = dmMatch[3];
    return `${d}.${m}.${y}`;
  }

  // Match YYYY-MM-DD or YYYY/MM/DD
  const ymMatch = str.match(/^(\d{4})[\.\/\-](\d{1,2})[\.\/\-](\d{1,2})/);
  if (ymMatch) {
    const y = ymMatch[1];
    const m = ymMatch[2].padStart(2, '0');
    const d = ymMatch[3].padStart(2, '0');
    return `${d}.${m}.${y}`;
  }

  // Fallback to JS Date parse
  const parsedD = new Date(str);
  if (!isNaN(parsedD.getTime())) {
    const d = String(parsedD.getDate()).padStart(2, '0');
    const m = String(parsedD.getMonth() + 1).padStart(2, '0');
    const y = parsedD.getFullYear();
    return `${d}.${m}.${y}`;
  }

  return str;
};

// Number cleaner: parses "25,000.00" -> number or formatted number
const parseNumberVal = (val) => {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') return val;
  const str = String(val).trim();
  const cleaned = str.replace(/,/g, '');
  if (!isNaN(Number(cleaned)) && cleaned !== '') {
    return Number(cleaned);
  }
  return str;
};

// Clean string
const cleanText = (val) => {
  if (val === null || val === undefined) return '';
  return String(val).trim();
};

/**
 * GET /api/report-sheets/:type
 * Returns all saved rows for the specified reportType ordered by rowOrder
 */
exports.getRows = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    if (!['poles', 'materials', 'services'].includes(type)) {
      return res.status(400).json({ message: 'Invalid report type' });
    }

    const rows = await ReportSheet.find({ reportType: type })
      .sort({ rowOrder: 1, createdAt: 1 })
      .lean();

    const formatted = rows.map((r) => ({
      _id: r._id,
      id: r._id.toString(),
      rowOrder: r.rowOrder,
      ...r.rowData,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }));

    res.json({
      success: true,
      data: formatted,
      total: formatted.length
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/report-sheets/:type/template
 * Downloads a blank template .xlsx matching the exact headers, order, and styling of the tab
 */
exports.downloadTemplate = async (req, res, next) => {
  try {
    const { type } = req.params;
    if (!['poles', 'materials', 'services'].includes(type)) {
      return res.status(400).json({ message: 'Invalid report type' });
    }
    const columns = getColumnsForType(type);
    const title = getTitleForType(type);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CEB Tender Management System';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(title, {
      pageSetup: {
        orientation: 'landscape',
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
      },
      views: [{ state: 'frozen', ySplit: 3 }]
    });

    worksheet.columns = columns.map(c => ({
      key: c.key,
      width: c.excelWidth || 18
    }));

    // Row 1: Document Title
    worksheet.mergeCells(1, 1, 1, columns.length);
    const titleCell = worksheet.getCell(1, 1);
    titleCell.value = `${title} Report Template`;
    titleCell.font = { bold: true, size: 16, name: 'Calibri', color: { argb: 'FF0F172A' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
    worksheet.getRow(1).height = 28;

    // Row 2: Subtitle
    worksheet.mergeCells(2, 1, 2, columns.length);
    const subCell = worksheet.getCell(2, 1);
    subCell.value = `Template for import. Fill data starting from row 4. Keep column order and headers intact.`;
    subCell.font = { size: 9, italic: true, name: 'Calibri', color: { argb: 'FF64748B' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'left' };
    worksheet.getRow(2).height = 18;

    // Row 3: Header Row
    const headerRow = worksheet.getRow(3);
    headerRow.height = 36;
    columns.forEach((col, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = col.header;
      cell.font = { bold: true, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF3F4F6' }
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${title}_Template.xlsx"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/report-sheets/:type/parse-preview
 * Accepts uploaded Excel file, parses it, validates against columns, and returns preview stats and rows without committing
 */
exports.parsePreview = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    if (!['poles', 'materials', 'services'].includes(type)) {
      return res.status(400).json({ message: 'Invalid report type' });
    }
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'Please select an Excel or CSV file to import.' });
    }

    const columns = getColumnsForType(type);
    let workbook;
    try {
      workbook = XLSX.read(req.file.buffer, {
        type: 'buffer',
        cellDates: true,
        cellText: false,
        raw: false
      });
    } catch (parseErr) {
      return res.status(400).json({
        message: 'Could not read spreadsheet file. Please verify file format (.xlsx, .xls, .csv).'
      });
    }

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return res.status(400).json({ message: 'The uploaded spreadsheet has no sheets.' });
    }

    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    if (!sheet) {
      return res.status(400).json({ message: 'The sheet appears to be empty.' });
    }

    // Convert sheet to array of rows (arrays of cells)
    const rawMatrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
      blankrows: false
    });

    if (!rawMatrix || rawMatrix.length === 0) {
      return res.status(400).json({ message: 'The spreadsheet contains no data rows.' });
    }

    // Locate header row: scan first 10 rows for matches against our column headers
    let headerRowIndex = -1;
    let headerColMap = {}; // colKey -> columnIndexInFile

    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    for (let r = 0; r < Math.min(rawMatrix.length, 10); r++) {
      const row = rawMatrix[r];
      if (!Array.isArray(row)) continue;
      let matchedCount = 0;
      const tempMap = {};

      columns.forEach(col => {
        const targetNorm = norm(col.header);
        const colIdx = row.findIndex(c => norm(c) === targetNorm);
        if (colIdx !== -1) {
          tempMap[col.key] = colIdx;
          matchedCount++;
        }
      });

      // If at least 3 columns or half the columns match, consider this the header row
      if (matchedCount >= Math.min(3, Math.ceil(columns.length / 2))) {
        headerRowIndex = r;
        headerColMap = tempMap;
        break;
      }
    }

    // Fallback: If no headers matched by name, assume columns are in template order on row index 0 or row index 2
    if (headerRowIndex === -1) {
      // Check if row 2 or 0 has enough non-empty cells
      let candidateRow = 0;
      if (rawMatrix.length > 2 && rawMatrix[2].filter(Boolean).length >= 3) {
        candidateRow = 2;
      }
      headerRowIndex = candidateRow;
      columns.forEach((col, idx) => {
        headerColMap[col.key] = idx;
      });
    }

    const previewRows = [];
    const errorRows = []; // { rowNumber, reason }

    for (let r = headerRowIndex + 1; r < rawMatrix.length; r++) {
      const rowCells = rawMatrix[r];
      if (!Array.isArray(rowCells)) continue;

      // Check if totally empty
      const isBlank = rowCells.every(c => c === null || c === undefined || String(c).trim() === '');
      if (isBlank) continue;

      const rowObj = {};
      columns.forEach(col => {
        const fileColIdx = headerColMap[col.key];
        const rawCell = fileColIdx !== undefined ? rowCells[fileColIdx] : '';
        const clean = cleanText(rawCell);

        // Date columns formatting
        if (col.key.toLowerCase().includes('date') || col.key.toLowerCase().includes('expiry') || col.key === 'paymentDate' || col.key === 'contractPeriod') {
          if (col.key === 'contractPeriod' && !clean.includes('.') && isNaN(new Date(clean).getTime())) {
            rowObj[col.key] = clean;
          } else {
            rowObj[col.key] = parseAndFormatDate(rawCell);
          }
        } else if (['unitPriceLkr', 'totalPrice', 'awardedPriceExVat', 'totalNoOfPoles', 'batchQuantity', 'deliveredQuantity', 'quantityWithUnit', 'no'].includes(col.key)) {
          rowObj[col.key] = clean;
        } else {
          rowObj[col.key] = clean;
        }
      });

      // Check row validity: at least one key column should have content
      const hasAnyContent = Object.values(rowObj).some(v => v !== '');
      if (!hasAnyContent) continue;

      previewRows.push(rowObj);
    }

    res.json({
      success: true,
      totalRows: previewRows.length,
      sampleRows: previewRows.slice(0, 10),
      allRows: previewRows,
      errors: errorRows
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/report-sheets/:type/import
 * Commits imported rows (mode = 'replace' | 'append')
 */
exports.commitImport = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    const { mode = 'replace', rows = [] } = req.body;

    if (!['poles', 'materials', 'services'].includes(type)) {
      return res.status(400).json({ message: 'Invalid report type' });
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ message: 'No rows provided for import.' });
    }

    const batchId = crypto.randomUUID();

    if (mode === 'replace') {
      await ReportSheet.deleteMany({ reportType: type });
    }

    // Determine starting order
    let startingOrder = 0;
    if (mode === 'append') {
      const highest = await ReportSheet.findOne({ reportType: type })
        .sort({ rowOrder: -1 })
        .select('rowOrder')
        .lean();
      if (highest) startingOrder = (highest.rowOrder || 0) + 1;
    }

    const docsToInsert = rows.map((r, idx) => ({
      reportType: type,
      rowOrder: startingOrder + idx,
      rowData: r,
      importBatchId: batchId,
      createdBy: req.user?._id || req.user?.id || null
    }));

    await ReportSheet.insertMany(docsToInsert);

    res.json({
      success: true,
      message: `Successfully ${mode === 'replace' ? 'imported (replaced)' : 'appended'} ${rows.length} rows.`,
      count: rows.length,
      batchId
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/report-sheets/:type/rows
 * Adds a single row manually
 */
exports.addRow = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    const { rowData = {} } = req.body;

    const highest = await ReportSheet.findOne({ reportType: type })
      .sort({ rowOrder: -1 })
      .select('rowOrder')
      .lean();
    const nextOrder = highest ? (highest.rowOrder || 0) + 1 : 0;

    const created = await ReportSheet.create({
      reportType: type,
      rowOrder: nextOrder,
      rowData,
      createdBy: req.user?._id || req.user?.id || null
    });

    res.status(201).json({
      success: true,
      data: {
        _id: created._id,
        id: created._id.toString(),
        rowOrder: created.rowOrder,
        ...created.rowData
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/report-sheets/:type/rows/:id
 * Updates cell data in a single row
 */
exports.updateRow = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type, id } = req.params;
    const { rowData } = req.body;

    const row = await ReportSheet.findOne({ _id: id, reportType: type });
    if (!row) {
      return res.status(404).json({ message: 'Row not found' });
    }

    if (rowData && typeof rowData === 'object') {
      row.rowData = {
        ...row.rowData,
        ...rowData
      };
      row.markModified('rowData');
    }

    await row.save();

    res.json({
      success: true,
      data: {
        _id: row._id,
        id: row._id.toString(),
        rowOrder: row.rowOrder,
        ...row.rowData
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/report-sheets/:type/rows/:id
 * Deletes a single row
 */
exports.deleteRow = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type, id } = req.params;
    const deleted = await ReportSheet.findOneAndDelete({ _id: id, reportType: type });
    if (!deleted) {
      return res.status(404).json({ message: 'Row not found' });
    }
    res.json({ success: true, message: 'Row deleted' });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/report-sheets/:type
 * Clears all rows for the report type
 */
exports.clearAll = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    await ReportSheet.deleteMany({ reportType: type });
    res.json({ success: true, message: `All ${type} table data cleared.` });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/report-sheets/:type/export
 * Exports currently provided table rows (or DB rows) as an Excel or PDF buffer
 */
exports.exportReport = async (req, res, next) => {
  try {
    if (!checkClerk2OrAdmin(req)) {
      return res.status(403).json({ message: 'Access denied. Clerk 2 only.' });
    }
    const { type } = req.params;
    const { format = 'xlsx', rows: inputRows } = req.body;
    const columns = getColumnsForType(type);
    const title = getTitleForType(type);

    let rows = inputRows;
    if (!rows || !Array.isArray(rows)) {
      const dbRows = await ReportSheet.find({ reportType: type }).sort({ rowOrder: 1 }).lean();
      rows = dbRows.map(r => r.rowData);
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const filename = `${title}_Report_${todayStr}.${format}`;

    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = req.user?.username || 'CEB Tender Management System';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet(title, {
        pageSetup: {
          orientation: 'landscape',
          paperSize: 9,
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0
        },
        views: [{ state: 'frozen', ySplit: 3 }]
      });

      worksheet.columns = columns.map(c => ({
        key: c.key,
        width: c.excelWidth || 18
      }));

      // Row 1: Title
      worksheet.mergeCells(1, 1, 1, columns.length);
      const titleCell = worksheet.getCell(1, 1);
      titleCell.value = title;
      titleCell.font = { bold: true, size: 16, name: 'Calibri', color: { argb: 'FF0F172A' } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
      worksheet.getRow(1).height = 28;

      // Row 2: Subtitle
      worksheet.mergeCells(2, 1, 2, columns.length);
      const subCell = worksheet.getCell(2, 1);
      subCell.value = `Generated: ${new Date().toLocaleDateString('en-GB')} | User: ${req.user?.username || 'Clerk 2'}`;
      subCell.font = { size: 9, italic: true, name: 'Calibri', color: { argb: 'FF64748B' } };
      subCell.alignment = { vertical: 'middle', horizontal: 'left' };
      worksheet.getRow(2).height = 18;

      // Row 3: Header Row
      const headerRow = worksheet.getRow(3);
      headerRow.height = 36;
      columns.forEach((col, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = col.header;
        cell.font = { bold: true, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF3F4F6' }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF000000' } },
          left: { style: 'thin', color: { argb: 'FF000000' } },
          bottom: { style: 'thin', color: { argb: 'FF000000' } },
          right: { style: 'thin', color: { argb: 'FF000000' } }
        };
      });

      // Data Rows
      rows.forEach((r, rowIdx) => {
        const excelRow = worksheet.getRow(4 + rowIdx);
        excelRow.height = 22;
        columns.forEach((col, colIdx) => {
          const cell = excelRow.getCell(colIdx + 1);
          const val = r[col.key] !== undefined && r[col.key] !== null ? r[col.key] : '';
          cell.value = val;
          cell.font = { size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
          cell.alignment = {
            vertical: 'middle',
            horizontal: col.align || 'left',
            wrapText: true
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
          };
        });
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      await workbook.xlsx.write(res);
      return res.end();
    }

    if (format === 'pdf') {
      // PDF generation
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument({
        layout: 'landscape',
        size: 'A4',
        margins: { top: 20, bottom: 20, left: 15, right: 15 }
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);

      doc.fontSize(14).font('Helvetica-Bold').text(`${title} Report`, { align: 'left' });
      doc.fontSize(8).font('Helvetica-Oblique').text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, { align: 'left' });
      doc.moveDown(0.5);

      // Render simple table
      const totalWidth = 841.89 - 30; // Landscape A4 width minus margins
      const colWidth = totalWidth / columns.length;

      // Draw header
      doc.fontSize(7).font('Helvetica-Bold');
      columns.forEach((col, idx) => {
        doc.text(col.header, 15 + idx * colWidth, doc.y, {
          width: colWidth - 2,
          align: 'center'
        });
      });
      doc.moveDown(0.5);

      // Draw rows
      doc.fontSize(6).font('Helvetica');
      rows.forEach((r) => {
        if (doc.y > 550) doc.addPage();
        const startY = doc.y;
        columns.forEach((col, idx) => {
          const val = r[col.key] !== undefined && r[col.key] !== null ? String(r[col.key]) : '';
          doc.text(val, 15 + idx * colWidth, startY, {
            width: colWidth - 2,
            align: col.align || 'left'
          });
        });
        doc.moveDown(0.3);
      });

      doc.end();
    }
  } catch (err) {
    next(err);
  }
};
