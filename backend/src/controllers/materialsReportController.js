const MaterialRecord = require('../models/MaterialRecord');
const Record = require('../models/Record');
const Supplier = require('../models/Supplier');
const AuditLog = require('../models/AuditLog');
const { getClientIp, getUserAgent } = require('../utils/ipHelper');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { MATERIALS_REPORT_COLUMNS } = require('../config/materialsReportColumns');
const { applyFullExcelBorders } = require('../utils/reportGridHelper');
const { isCategoryInScope, getCategoryFilterForScope } = require('../config/reportScope');
const mongoose = require('mongoose');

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

// Format numbers with thousand separators and 2 decimals (e.g. 26,650.62)
function formatMoney(num) {
  if (num === null || num === undefined || num === '') return '';
  const val = Number(num);
  if (isNaN(val)) return '';
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Builds structured Materials Report rows with merge groupings.
 * Grouping rule:
 * Items sharing the same award (same tender + awardGroupId, or same tender + awardedSupplier + awardDate)
 * merge "Awarded to", "Award date", "Total Price", and "Payement Date".
 */
async function buildMaterialsReportData(filterQuery = {}) {
  const { tenderId, supplierId, itemCode, from, to } = filterQuery;

  // 1. Identify tenders in scope: either have MaterialRecord items OR category in materials scope
  const matRecordTenderIds = await MaterialRecord.distinct('record_id');
  const categoryCondition = getCategoryFilterForScope('materials');
  const scopeCondition = {
    $or: [
      { _id: { $in: matRecordTenderIds } },
      categoryCondition
    ]
  };

  const tenderFilter = { $and: [scopeCondition] };
  if (tenderId && mongoose.Types.ObjectId.isValid(tenderId)) {
    tenderFilter.$and.push({ _id: tenderId });
  }

  const scopedTenders = await Record.find(tenderFilter, { _id: 1 }).lean();
  const allowedTenderIds = scopedTenders.map(t => t._id);

  // Build filter for MaterialRecord: must belong to scoped tenders
  const matFilter = {
    record_id: { $in: allowedTenderIds }
  };
  if (supplierId && mongoose.Types.ObjectId.isValid(supplierId)) {
    matFilter.awarded_supplier = supplierId;
  }
  if (itemCode && String(itemCode).trim()) {
    matFilter.item_code = new RegExp(String(itemCode).trim(), 'i');
  }

  // Find material records
  let materials = await MaterialRecord.find(matFilter)
    .populate('record_id')
    .populate('awarded_supplier')
    .lean();

  if (!materials) materials = [];

  // Filter by date range (Award Date)
  if (from || to) {
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;
    if (toDate) toDate.setHours(23, 59, 59, 999);

    materials = materials.filter(m => {
      if (!m.award_date) return false;
      const d = new Date(m.award_date);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }

  // Map to flat row structures
  const mappedRows = materials.map(m => {
    const tenderDoc = m.record_id || {};
    const tenderNo = m.tender_number || tenderDoc.tender_number || '';

    // Item Code display: if empty or "no pl", show "No PL"
    let displayItemCode = m.item_code || '';
    if (!displayItemCode || displayItemCode.toLowerCase() === 'no pl') {
      displayItemCode = 'No PL';
    }

    // Material Name (wide column, wraps onto 2 lines)
    const materialName = m.description || '';

    // Quantity with Unit text
    const qtyNum = m.quantity !== undefined && m.quantity !== null ? Number(m.quantity) : 0;
    const unitStr = m.unit || 'Nos';
    const quantityWithUnit = qtyNum ? `${qtyNum} ${unitStr}`.trim() : (unitStr ? `0 ${unitStr}` : '');

    // Awarded supplier
    let awardedTo = m.awarded_to || '';
    if (!awardedTo && m.awarded_supplier && m.awarded_supplier.name) {
      awardedTo = m.awarded_supplier.name;
    }
    if (!awardedTo && tenderDoc.awarded_to) {
      awardedTo = tenderDoc.awarded_to;
    }

    // Dates
    const awardDate = formatReportDate(m.award_date || tenderDoc.approved_date);
    const paymentDate = formatReportDate(m.payment_date);

    // Unit Price (LKR)
    const unitPriceRaw = m.unit_price !== undefined && m.unit_price !== null && m.unit_price !== '' && Number(m.unit_price) > 0
      ? Number(m.unit_price)
      : null;
    const unitPriceLkr = unitPriceRaw !== null ? formatMoney(unitPriceRaw) : '';

    // Total Price: if group award total price is set, use it; otherwise m.total_price or qty * unitPrice
    let totalPriceRaw = null;
    if (m.award_total_price !== undefined && m.award_total_price !== null && m.award_total_price !== '' && Number(m.award_total_price) > 0) {
      totalPriceRaw = Number(m.award_total_price);
    } else if (m.total_price !== undefined && m.total_price !== null && m.total_price !== '' && Number(m.total_price) > 0) {
      totalPriceRaw = Number(m.total_price);
    } else if (qtyNum && unitPriceRaw) {
      totalPriceRaw = qtyNum * unitPriceRaw;
    }

    const totalPriceFormatted = totalPriceRaw !== null ? formatMoney(totalPriceRaw) : '';

    // Group key for merging:
    // If awardGroupId is present, group by tender + awardGroupId
    // Else if awardedTo exists and awardDate exists, group by tender + awardedTo + awardDate + (lump sum total price if shared)
    let awardGroupKey = '';
    if (m.award_group_id && String(m.award_group_id).trim()) {
      awardGroupKey = `GID:${tenderNo}::${String(m.award_group_id).trim()}`;
    } else if (awardedTo && awardDate) {
      awardGroupKey = `AUTO:${tenderNo}::${awardedTo}::${awardDate}::${totalPriceRaw || ''}`;
    } else {
      awardGroupKey = `SINGLE:${m._id}`;
    }

    return {
      id: m._id.toString(),
      itemCode: displayItemCode,
      materialName,
      tenderOrQuotationNo: tenderNo,
      quantityNum: qtyNum,
      unit: unitStr,
      quantityWithUnit,
      awardedTo,
      awardDate,
      unitPriceRaw,
      unitPriceLkr,
      totalPriceRaw,
      totalPrice: totalPriceFormatted,
      paymentDate,
      awardGroupKey
    };
  });

  // Sort: Tender or Quotation No ascending, then Item Code ascending
  mappedRows.sort((a, b) => {
    const tCmp = (a.tenderOrQuotationNo || '').localeCompare(b.tenderOrQuotationNo || '');
    if (tCmp !== 0) return tCmp;
    return (a.itemCode || '').localeCompare(b.itemCode || '');
  });

  // Calculate vertical merges for columns:
  // Awarded to (col 5), Award date (col 6), Total Price (col 8), Payement Date (col 9)
  const awardMerges = []; // { startRowIndex, endRowIndex, rowCount }
  let i = 0;
  while (i < mappedRows.length) {
    const curKey = mappedRows[i].awardGroupKey;
    const isSingle = curKey.startsWith('SINGLE:');

    let j = i + 1;
    if (!isSingle) {
      while (j < mappedRows.length && mappedRows[j].awardGroupKey === curKey) {
        j++;
      }
    }

    const count = j - i;
    awardMerges.push({
      startRowIndex: i,
      endRowIndex: j - 1,
      rowCount: count
    });

    i = j;
  }

  return { rows: mappedRows, awardMerges };
}

// ─── EXCEL GENERATOR (exceljs) ────────────────────────────────────────────────
async function generateMaterialsExcel(reportData, metadata = {}) {
  const { rows, awardMerges } = reportData;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = metadata.user || 'CEB Tender Management System';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Materials', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    },
    views: [{ state: 'frozen', ySplit: 3 }] // Freeze rows 1-3
  });

  // Column definitions
  worksheet.columns = MATERIALS_REPORT_COLUMNS.map(col => ({
    key: col.key,
    width: col.excelWidth
  }));

  // Row 1: Document Title "Materials"
  worksheet.mergeCells(1, 1, 1, MATERIALS_REPORT_COLUMNS.length);
  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = 'Materials';
  titleCell.font = { bold: true, size: 16, name: 'Calibri', color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(1).height = 28;

  // Row 2: Metadata Subtitle
  worksheet.mergeCells(2, 1, 2, MATERIALS_REPORT_COLUMNS.length);
  const subCell = worksheet.getCell(2, 1);
  const genDateStr = formatReportDate(new Date());
  subCell.value = `Generated: ${genDateStr} | User: ${metadata.user || 'System'}`;
  subCell.font = { size: 9, italic: true, name: 'Calibri', color: { argb: 'FF64748B' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(2).height = 18;

  // Row 3: Single Header Row with exact 9 columns
  const headerRow = worksheet.getRow(3);
  headerRow.height = 36;
  MATERIALS_REPORT_COLUMNS.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3F4F6' } // clean light grey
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
  const dataIdxToExcelRow = [];

  rows.forEach((r, idx) => {
    dataIdxToExcelRow[idx] = currentExcelRow;
    const excelRow = worksheet.getRow(currentExcelRow);

    MATERIALS_REPORT_COLUMNS.forEach((col, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);

      if (col.key === 'unitPriceLkr') {
        cell.value = r.unitPriceRaw !== null ? r.unitPriceRaw : '';
      } else if (col.key === 'totalPrice') {
        cell.value = r.totalPriceRaw !== null ? r.totalPriceRaw : '';
      } else {
        cell.value = r[col.key] || '';
      }

      cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };

      if ((col.key === 'unitPriceLkr' || col.key === 'totalPrice') && typeof cell.value === 'number') {
        cell.numFmt = '#,##0.00';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.align === 'center') {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (col.align === 'right') {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    });

    excelRow.height = 24;
    currentExcelRow++;
  });

  // Apply vertical merges for columns:
  // Col 5: Awarded to, Col 6: Award date, Col 8: Total Price, Col 9: Payement Date
  for (const m of awardMerges) {
    if (m.rowCount > 1) {
      const topRow = dataIdxToExcelRow[m.startRowIndex];
      const bottomRow = dataIdxToExcelRow[m.endRowIndex];
      if (topRow && bottomRow && bottomRow >= topRow) {
        [5, 6, 8, 9].forEach(colIndex => {
          try {
            worksheet.mergeCells(topRow, colIndex, bottomRow, colIndex);
          } catch (e) {}
        });
      }
    }
  }

  // Apply full thin black borders to ALL cells in table range
  const lastExcelRow = Math.max(3, currentExcelRow - 1);
  applyFullExcelBorders(worksheet, 3, lastExcelRow, 1, MATERIALS_REPORT_COLUMNS.length);

  return await workbook.xlsx.writeBuffer();
}

// ─── PDF GENERATOR (pdfkit, A4 Landscape) ────────────────────────────────────
function generateMaterialsPdf(reportData, metadata = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 20,
        bufferPages: true,
        info: {
          Title: 'Materials',
          Author: metadata.user || 'CEB System',
          CreationDate: new Date()
        }
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = 841.89;
      const pageHeight = 595.28;
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2); // 801.89 pt

      // Calculate column widths proportional to MATERIALS_REPORT_COLUMNS
      const totalPdfWidthConfig = MATERIALS_REPORT_COLUMNS.reduce((sum, c) => sum + c.pdfWidth, 0);
      const scale = contentWidth / totalPdfWidthConfig;
      const computedColumns = MATERIALS_REPORT_COLUMNS.map(c => ({
        header: c.header,
        key: c.key,
        align: c.align,
        width: Math.floor(c.pdfWidth * scale)
      }));

      // Adjust last column to absorb rounding
      const currentTotal = computedColumns.reduce((sum, c) => sum + c.width, 0);
      computedColumns[computedColumns.length - 1].width += (contentWidth - currentTotal);

      const headerHeight = 30;
      let tableStartYOnPage = margin + 34;

      function drawReportHeader() {
        // Document Title "Materials"
        doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a')
          .text('Materials', margin, margin);

        const genInfo = `Generated: ${formatReportDate(new Date())} | User: ${metadata.user || 'System'}`;
        doc.font('Helvetica').fontSize(8).fillColor('#64748b')
          .text(genInfo, margin, margin + 20);

        const headerY = margin + 34;

        // Header Background
        doc.rect(margin, headerY, contentWidth, headerHeight).fill('#f3f4f6');

        let curX = margin;
        for (const col of computedColumns) {
          doc.lineWidth(0.5).strokeColor('#000000');
          doc.rect(curX, headerY, col.width, headerHeight).stroke();
          doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#000000')
            .text(col.header, curX + 2, headerY + 4, {
              width: col.width - 4,
              align: 'center',
              lineBreak: true
            });
          curX += col.width;
        }

        // Outer header frame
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
      const rowHeight = 22;
      const { rows } = reportData;

      rows.forEach((r, idx) => {
        // Check page break
        if (startY + rowHeight > pageHeight - 35) {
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
          doc.font('Helvetica').fontSize(7.5).fillColor('#111827')
            .text(String(val), curX + 2, startY + 6, {
              width: col.width - 4,
              align: col.align,
              ellipsis: true
            });

          curX += col.width;
        });

        startY += rowHeight;
      });

      // Close bottom and side borders on final page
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

// ─── API HANDLER: GET /api/reports/materials ──────────────────────────────────
exports.getMaterialsReport = async (req, res, next) => {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    const filterQuery = {
      tenderId: req.query.tenderId || '',
      supplierId: req.query.supplierId || '',
      itemCode: req.query.itemCode || '',
      from: req.query.from || '',
      to: req.query.to || ''
    };

    const reportData = await buildMaterialsReportData(filterQuery);

    const userName = req.user ? (req.user.name || req.user.email) : 'System';
    const metadata = { user: userName };

    // Record audit log for export
    if (format === 'pdf' || format === 'xlsx') {
      const typeStr = format === 'pdf' ? 'PDF' : 'Excel';
      await AuditLog.create({
        user: userName,
        type: 'export',
        message: `Exported Materials Report (${typeStr}) with ${reportData.rows.length} rows`,
        ip_address: getClientIp(req),
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req)
      }).catch(err => console.error('AuditLog failed:', err.message));
    }

    if (format === 'xlsx') {
      const excelBuffer = await generateMaterialsExcel(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Materials_Report_${todayStr}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(excelBuffer);
    }

    if (format === 'pdf') {
      const pdfBuffer = await generateMaterialsPdf(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Materials_Report_${todayStr}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdfBuffer);
    }

    // Default JSON response
    res.json({
      success: true,
      data: reportData.rows,
      awardMerges: reportData.awardMerges,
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
