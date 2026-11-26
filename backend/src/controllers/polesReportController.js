const Record = require('../models/Record');
const PoleRecord = require('../models/PoleRecord');
const Supplier = require('../models/Supplier');
const AuditLog = require('../models/AuditLog');
const { getClientIp, getUserAgent } = require('../utils/ipHelper');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { applyFullExcelBorders } = require('../utils/reportGridHelper');
const { isCategoryInScope, getCategoryFilterForScope } = require('../config/reportScope');

// Date formatter dd.mm.yyyy (e.g. 30.07.2026)
function formatReportDate(d) {
  if (!d) return '';
  const dateObj = d instanceof Date ? d : new Date(d);
  if (isNaN(dateObj.getTime())) return '';
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();
  return `${day}.${month}.${year}`;
}

// Number formatter with thousand separators and 2 decimals (e.g. 17,000.00)
function formatMoney(num) {
  if (num === null || num === undefined || num === '') return '';
  const val = Number(num);
  if (isNaN(val)) return '';
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Builds the structured Poles Report rows and merge spans.
 * Returns: { rows, tenderMerges, supplierMerges }
 */
async function buildPolesReportData(filterQuery = {}) {
  const { tenderId, from, to, supplierId, status } = filterQuery;

  // 1. Identify distinct tender IDs that have PoleRecord batches
  const poleRecordTenderIds = await PoleRecord.distinct('record_id');

  // Find all tenders that either have PoleRecord batches OR match poles category
  const categoryCondition = getCategoryFilterForScope('poles');
  const scopeCondition = {
    $or: [
      { _id: { $in: poleRecordTenderIds } },
      categoryCondition
    ]
  };

  const recordFilter = { $and: [scopeCondition] };
  if (tenderId) {
    recordFilter.$and.push({ _id: tenderId });
  }
  if (status && status !== 'All') {
    recordFilter.$and.push({ status: status });
  }

  // Find records (tenders)
  let tenders = await Record.find(recordFilter)
    .populate('awarded_supplier')
    .sort({ tender_number: 1 })
    .lean();

  if (!tenders) tenders = [];

  const tenderIds = tenders.map(t => t._id);

  // 2. Fetch pole batches for these tenders
  const poleFilter = { record_id: { $in: tenderIds } };
  if (supplierId && supplierId !== 'All') {
    const mongoose = require('mongoose');
    if (mongoose.Types.ObjectId.isValid(supplierId)) {
      poleFilter.$or = [
        { supplier: supplierId },
        { supplier_name: new RegExp(supplierId, 'i') }
      ];
    } else {
      poleFilter.supplier_name = new RegExp(supplierId, 'i');
    }
  }

  // Date range filtering: Awarded Date or Delivery Due Date
  if (from || to) {
    const dateOr = [];
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(`${to}T23:59:59.999Z`) : null;

    if (fromDate && toDate) {
      dateOr.push({ awarded_date: { $gte: fromDate, $lte: toDate } });
      dateOr.push({ delivery_due_date: { $gte: fromDate, $lte: toDate } });
      dateOr.push({ delivery_date: { $gte: fromDate, $lte: toDate } });
    } else if (fromDate) {
      dateOr.push({ awarded_date: { $gte: fromDate } });
      dateOr.push({ delivery_due_date: { $gte: fromDate } });
      dateOr.push({ delivery_date: { $gte: fromDate } });
    } else if (toDate) {
      dateOr.push({ awarded_date: { $lte: toDate } });
      dateOr.push({ delivery_due_date: { $lte: toDate } });
      dateOr.push({ delivery_date: { $lte: toDate } });
    }
    if (dateOr.length > 0) {
      poleFilter.$or = poleFilter.$or ? [{ $and: [{ $or: poleFilter.$or }, { $or: dateOr }] }] : dateOr;
    }
  }

  const poleBatches = await PoleRecord.find(poleFilter)
    .populate('supplier')
    .sort({ created_at: 1 })
    .lean();

  // Group poles by tender_id
  const polesByTender = {};
  for (const p of poleBatches) {
    const tid = p.record_id.toString();
    if (!polesByTender[tid]) polesByTender[tid] = [];
    polesByTender[tid].push(p);
  }

  // 3. Assemble flat rows with hierarchical grouping: Tender -> Supplier -> Batch
  // Strictly only include tenders that have pole records (no empty fallback rows for non-pole tenders)
  const reportRows = [];
  const tenderMerges = []; // { startRowIndex, endRowIndex, rowCount }
  const supplierMerges = []; // { startRowIndex, endRowIndex, rowCount }

  for (const tender of tenders) {
    const tid = tender._id.toString();
    const batches = polesByTender[tid] || [];

    // Tenders without pole batches must NOT produce rows
    if (batches.length === 0) {
      continue;
    }

    // Tender level fields
    const tenderNumber = tender.tender_number || '';
    const plCode = tender.pl_code || '';
    const tenderOpeningDate = formatReportDate(tender.bid_open_date || tender.bidStartDate);

    // Group batches by supplier
    const supplierGroups = {};
    for (const b of batches) {
      let suppName = b.supplier_name;
      if (!suppName && b.supplier && b.supplier.name) {
        suppName = b.supplier.name;
      }
      if (!suppName) {
        suppName = tender.awarded_to || (tender.awarded_supplier ? tender.awarded_supplier.name : '') || 'Unassigned';
      }
      if (!supplierGroups[suppName]) supplierGroups[suppName] = [];
      supplierGroups[suppName].push(b);
    }

    const tenderStartRow = reportRows.length;

    for (const [suppName, suppBatches] of Object.entries(supplierGroups)) {
      const supplierStartRow = reportRows.length;

      for (const b of suppBatches) {
        const typeOfPole = b.computed_label || `${b.pole_length || ''}m/${b.pole_weight || ''}kg ${b.pole_type || ''} Poles`.trim();
        const totalNoOfPoles = b.total_poles !== undefined && b.total_poles !== null ? b.total_poles : '';
        const batchUnitPrice = b.unit_price !== undefined && b.unit_price !== null ? b.unit_price : '';
        const batchAwardedDate = formatReportDate(b.awarded_date || tender.approved_date);
        const pbExpiry = formatReportDate(b.performance_bond_expiry || tender.performance_bond_expiry || tender.bid_validity_period);

        reportRows.push({
          tender: tenderNumber,
          typeOfPole,
          plCode: b.pl_code || plCode,
          totalNoOfPoles: totalNoOfPoles ? String(totalNoOfPoles) : '',
          tenderOpeningDate,
          awardedTo: suppName,
          awardedDate: batchAwardedDate,
          unitPriceLkr: formatMoney(batchUnitPrice),
          unitPriceLkrRaw: batchUnitPrice !== '' ? Number(batchUnitPrice) : null,
          performanceBondExpiry: pbExpiry,
          serialNumbersAssigned: b.serial_number_assign || '',
          batchNo: b.batch_no || '',
          batchQuantity: b.batch_quantity !== undefined && b.batch_quantity !== null && b.batch_quantity !== '' ? String(b.batch_quantity) : '',
          deliveryDueDate: formatReportDate(b.delivery_due_date || b.delivery_date),
          readyLetterReceivedDate: formatReportDate(b.ready_letter_received_date),
          testedSerialNumbers: b.tested_serial_numbers || '',
          testingTeamAppointedDate: formatReportDate(b.testing_team_appointed_date),
          teamMembers: b.team_members || '',
          testReportReceivedOn: formatReportDate(b.test_report_received_on),
          testPass: b.test_pass || '',
          deliveredQuantity: b.delivered_quantity !== undefined && b.delivered_quantity !== null && b.delivered_quantity !== '' ? String(b.delivered_quantity) : '',
          grnSignedDate: formatReportDate(b.grn_signed_date),
          paymentProcessedDate: formatReportDate(b.payment_process_date),
          remarks: b.remarks || ''
        });
      }

      const supplierEndRow = reportRows.length - 1;
      supplierMerges.push({
        startRowIndex: supplierStartRow,
        endRowIndex: supplierEndRow,
        rowCount: supplierEndRow - supplierStartRow + 1
      });
    }

    const tenderEndRow = reportRows.length - 1;
    tenderMerges.push({
      startRowIndex: tenderStartRow,
      endRowIndex: tenderEndRow,
      rowCount: tenderEndRow - tenderStartRow + 1
    });
  }

  return { rows: reportRows, tenderMerges, supplierMerges };
}

const { POLES_REPORT_COLUMNS } = require('../config/polesReportColumns');

// ─── EXCEL GENERATOR (exceljs) ────────────────────────────────────────────────
async function generatePolesExcel(reportData, metadata = {}) {
  const { rows, tenderMerges, supplierMerges } = reportData;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = metadata.user || 'CEB Tender Management System';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Poles', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    },
    views: [{ state: 'frozen', ySplit: 3 }] // Freeze above row 4 (title is 1-2, table header is 3)
  });

  // Column definitions from shared config
  worksheet.columns = POLES_REPORT_COLUMNS.map(col => ({
    key: col.key,
    width: col.excelWidth
  }));

  // Row 1: Document Title "Poles"
  worksheet.mergeCells(1, 1, 1, POLES_REPORT_COLUMNS.length);
  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = 'Poles';
  titleCell.font = { bold: true, size: 16, name: 'Calibri', color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(1).height = 28;

  // Row 2: Metadata subtitle (Generated date & Generated by)
  worksheet.mergeCells(2, 1, 2, POLES_REPORT_COLUMNS.length);
  const subCell = worksheet.getCell(2, 1);
  const genDateStr = formatReportDate(new Date());
  subCell.value = `Generated: ${genDateStr} | User: ${metadata.user || 'System'}`;
  subCell.font = { size: 9, italic: true, name: 'Calibri', color: { argb: 'FF64748B' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(2).height = 18;

  // Row 3: Single header row with EXACT 22 headings
  const headerRow = worksheet.getRow(3);
  headerRow.height = 36;
  POLES_REPORT_COLUMNS.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' } // clean light grey fill
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF000000' } },
      left: { style: 'thin', color: { argb: 'FF000000' } },
      bottom: { style: 'thin', color: { argb: 'FF000000' } },
      right: { style: 'thin', color: { argb: 'FF000000' } }
    };
  });

  // Data rows start at row 4
  const dataStartRow = 4;
  let currentExcelRow = dataStartRow;

  // Keep track of Excel row index for each data row idx to correctly handle note rows
  const dataIdxToExcelRow = [];

  rows.forEach((r, idx) => {
    dataIdxToExcelRow[idx] = currentExcelRow;

    const rowObj = {};
    POLES_REPORT_COLUMNS.forEach(col => {
      if (col.key === 'unitPriceLkr') {
        rowObj[col.key] = r.unitPriceLkrRaw !== null && r.unitPriceLkrRaw !== undefined ? r.unitPriceLkrRaw : (r.unitPriceLkr || '');
      } else if (['totalNoOfPoles', 'batchQuantity', 'deliveredQuantity'].includes(col.key)) {
        const val = r[col.key];
        rowObj[col.key] = val !== '' && !isNaN(Number(val)) ? Number(val) : (val || '');
      } else {
        rowObj[col.key] = r[col.key] || '';
      }
    });

    const excelRow = worksheet.getRow(currentExcelRow);
    POLES_REPORT_COLUMNS.forEach((col, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);
      cell.value = rowObj[col.key];
      cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };

      if (col.key === 'unitPriceLkr' && r.unitPriceLkrRaw !== null && r.unitPriceLkrRaw !== undefined) {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (['totalNoOfPoles', 'batchQuantity', 'deliveredQuantity'].includes(col.key)) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.align === 'center') {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    });
    excelRow.height = 22;
    currentExcelRow++;

    // If the record has remarks / note, add as a merged note row spanning batch/delivery columns (col 10 to 22)
    if (r.remarks && String(r.remarks).trim()) {
      const noteRow = worksheet.getRow(currentExcelRow);
      noteRow.height = 20;
      worksheet.mergeCells(currentExcelRow, 10, currentExcelRow, POLES_REPORT_COLUMNS.length);
      const noteCell = noteRow.getCell(10);
      noteCell.value = `Note: ${String(r.remarks).trim()}`;
      noteCell.font = { italic: true, size: 8.5, name: 'Calibri', color: { argb: 'FF374151' } };
      noteCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF9FAFB' }
      };
      noteCell.alignment = { vertical: 'middle', horizontal: 'left' };

      // Border for note cells
      for (let c = 10; c <= POLES_REPORT_COLUMNS.length; c++) {
        noteRow.getCell(c).border = {
          top: { style: 'thin', color: { argb: 'FF000000' } },
          left: { style: 'thin', color: { argb: 'FF000000' } },
          bottom: { style: 'thin', color: { argb: 'FF000000' } },
          right: { style: 'thin', color: { argb: 'FF000000' } }
        };
      }
      currentExcelRow++;
    }
  });

  // Vertical Merges: Tender level (columns 1-5)
  for (const tm of tenderMerges) {
    if (tm.rowCount > 1) {
      const topRow = dataIdxToExcelRow[tm.startRowIndex];
      const bottomRow = dataIdxToExcelRow[tm.endRowIndex];
      if (topRow && bottomRow && bottomRow >= topRow) {
        for (let col = 1; col <= 5; col++) {
          try {
            worksheet.mergeCells(topRow, col, bottomRow, col);
          } catch (e) {}
        }
      }
    }
  }

  // Vertical Merges: Supplier level (columns 6-9)
  for (const sm of supplierMerges) {
    if (sm.rowCount > 1) {
      const topRow = dataIdxToExcelRow[sm.startRowIndex];
      const bottomRow = dataIdxToExcelRow[sm.endRowIndex];
      if (topRow && bottomRow && bottomRow >= topRow) {
        for (let col = 6; col <= 9; col++) {
          try {
            worksheet.mergeCells(topRow, col, bottomRow, col);
          } catch (e) {}
        }
      }
    }
  }

  // Apply FULL grid borders across ALL cells (header + data + note rows, including merged and blank cells)
  const lastExcelRow = Math.max(3, currentExcelRow - 1);
  applyFullExcelBorders(worksheet, 3, lastExcelRow, 1, POLES_REPORT_COLUMNS.length);

  return await workbook.xlsx.writeBuffer();
}

// ─── PDF GENERATOR (pdfkit, A3 Landscape) ────────────────────────────────────
function generatePolesPdf(reportData, metadata = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A3',
        layout: 'landscape',
        margin: 20,
        bufferPages: true,
        info: {
          Title: 'Poles',
          Author: metadata.user || 'CEB System',
          CreationDate: new Date()
        }
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = 1190.55;
      const pageHeight = 841.89;
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2); // 1150.55 pt

      // Calculate column widths proportional to POLES_REPORT_COLUMNS
      const totalPdfWidthConfig = POLES_REPORT_COLUMNS.reduce((sum, c) => sum + c.pdfWidth, 0);
      const scale = contentWidth / totalPdfWidthConfig;
      const computedColumns = POLES_REPORT_COLUMNS.map(c => ({
        header: c.header,
        key: c.key,
        align: c.align,
        width: Math.floor(c.pdfWidth * scale)
      }));

      // Adjust last column to absorb rounding
      const currentTotal = computedColumns.reduce((sum, c) => sum + c.width, 0);
      computedColumns[computedColumns.length - 1].width += (contentWidth - currentTotal);

      const headerHeight = 28;

      let tableStartYOnPage = margin + 34;

      function drawReportHeader() {
        // Document Title "Poles"
        doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a')
          .text('Poles', margin, margin);

        const genInfo = `Generated: ${formatReportDate(new Date())} | User: ${metadata.user || 'System'}`;
        doc.font('Helvetica').fontSize(8).fillColor('#64748b')
          .text(genInfo, margin, margin + 20);

        const headerY = margin + 34;

        // Header Background: clean light grey
        doc.rect(margin, headerY, contentWidth, headerHeight).fill('#f3f4f6');

        let curX = margin;
        for (const col of computedColumns) {
          doc.lineWidth(0.5).strokeColor('#000000');
          doc.rect(curX, headerY, col.width, headerHeight).stroke();
          doc.font('Helvetica-Bold').fontSize(6.5).fillColor('#000000')
            .text(col.header, curX + 2, headerY + 4, {
              width: col.width - 4,
              align: 'center',
              lineBreak: true
            });
          curX += col.width;
        }

        // Outer header border - exact 0.5pt line width as cells
        doc.lineWidth(0.5).strokeColor('#000000');
        doc.rect(margin, headerY, contentWidth, headerHeight).stroke();

        tableStartYOnPage = headerY;
        return headerY + headerHeight;
      }

      function closePageTableBottom(currentY) {
        doc.lineWidth(0.5).strokeColor('#000000');
        doc.moveTo(margin, currentY).lineTo(margin + contentWidth, currentY).stroke();
        doc.moveTo(margin, tableStartYOnPage).lineTo(margin, currentY).stroke();
        doc.moveTo(margin + contentWidth, tableStartYOnPage).lineTo(margin + contentWidth, currentY).stroke();
      }

      let startY = drawReportHeader();
      const rowHeight = 18;

      const { rows } = reportData;

      rows.forEach((r, idx) => {
        // Page break check (account for data row + possible note row)
        const neededHeight = r.remarks ? rowHeight + 16 : rowHeight;
        if (startY + neededHeight > pageHeight - 35) {
          closePageTableBottom(startY);
          doc.addPage();
          startY = drawReportHeader();
        }

        const isEven = idx % 2 === 0;
        doc.rect(margin, startY, contentWidth, rowHeight).fill(isEven ? '#ffffff' : '#fafafa');

        let curX = margin;
        computedColumns.forEach(col => {
          doc.lineWidth(0.5).strokeColor('#000000');
          doc.rect(curX, startY, col.width, rowHeight).stroke();
          const val = r[col.key] || '';

          doc.font('Helvetica').fontSize(6.5).fillColor('#111827')
            .text(String(val), curX + 2, startY + 5, {
              width: col.width - 4,
              align: col.align,
              ellipsis: true
            });

          curX += col.width;
        });

        startY += rowHeight;

        // Merged note row if remarks exist
        if (r.remarks && String(r.remarks).trim()) {
          const noteHeight = 14;
          // Calculate start X for column 10 (index 9)
          let noteStartX = margin;
          for (let i = 0; i < 9; i++) {
            noteStartX += computedColumns[i].width;
          }
          const noteWidth = (margin + contentWidth) - noteStartX;

          // For the blank cells in columns 1-9 on note line, draw empty grid cells
          let emptyX = margin;
          for (let i = 0; i < 9; i++) {
            doc.lineWidth(0.5).strokeColor('#000000');
            doc.rect(emptyX, startY, computedColumns[i].width, noteHeight).stroke();
            emptyX += computedColumns[i].width;
          }

          doc.rect(noteStartX, startY, noteWidth, noteHeight).fill('#f9fafb');
          doc.lineWidth(0.5).strokeColor('#000000');
          doc.rect(noteStartX, startY, noteWidth, noteHeight).stroke();

          doc.font('Helvetica-Oblique').fontSize(6).fillColor('#374151')
            .text(`Note: ${String(r.remarks).trim()}`, noteStartX + 4, startY + 3, {
              width: noteWidth - 8,
              ellipsis: true
            });

          startY += noteHeight;
        }
      });

      // Close the bottom and outer frame of the table on the last page
      closePageTableBottom(startY);

      // Add Page Numbers in footer of all pages
      const pages = doc.bufferedPageRange();
      for (let i = 0; i < pages.count; i++) {
        doc.switchToPage(i);
        const footerY = pageHeight - 20;
        doc.font('Helvetica').fontSize(7).fillColor('#64748b')
          .text(`Page ${i + 1} of ${pages.count} — Ceylon Electricity Board Tender Management System`, margin, footerY, {
            align: 'center',
            width: contentWidth
          });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ─── API HANDLER: GET /api/reports/poles ──────────────────────────────────────
exports.getPolesReport = async (req, res, next) => {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    const filterQuery = {
      tenderId: req.query.tenderId || '',
      from: req.query.from || '',
      to: req.query.to || '',
      supplierId: req.query.supplierId || '',
      status: req.query.status || ''
    };

    const reportData = await buildPolesReportData(filterQuery);

    const userName = req.user ? (req.user.name || req.user.email) : 'System';
    const metadata = { user: userName };

    // Record audit log for export
    if (format === 'pdf' || format === 'xlsx') {
      const typeStr = format === 'pdf' ? 'PDF' : 'Excel';
      await AuditLog.create({
        user: userName,
        type: 'export',
        message: `Exported Poles Report (${typeStr}) with ${reportData.rows.length} rows`,
        ip_address: getClientIp(req),
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req)
      }).catch(err => console.error('AuditLog failed:', err.message));
    }

    if (format === 'xlsx') {
      const excelBuffer = await generatePolesExcel(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Poles_Report_${todayStr}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(excelBuffer);
    }

    if (format === 'pdf') {
      const pdfBuffer = await generatePolesPdf(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Poles_Report_${todayStr}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdfBuffer);
    }

    // Default: json
    return res.json({
      success: true,
      data: reportData.rows,
      tenderMerges: reportData.tenderMerges,
      supplierMerges: reportData.supplierMerges,
      meta: {
        totalRows: reportData.rows.length,
        generatedAt: new Date().toISOString(),
        user: userName
      }
    });
  } catch (err) {
    next(err);
  }
};
