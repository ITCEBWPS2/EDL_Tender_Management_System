const Record = require('../models/Record');
const ServiceRecord = require('../models/ServiceRecord');
const Supplier = require('../models/Supplier');
const AuditLog = require('../models/AuditLog');
const { getClientIp, getUserAgent } = require('../utils/ipHelper');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { SERVICES_REPORT_COLUMNS } = require('../config/servicesReportColumns');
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

// Contract Period format yyyy.mm.dd (e.g. 2026.03.16 - 2027.03.15)
function formatContractPeriod(start, end) {
  const formatPeriodDate = (d) => {
    if (!d) return '';
    const dateObj = d instanceof Date ? d : new Date(d);
    if (isNaN(dateObj.getTime())) return '';
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${year}.${month}.${day}`;
  };

  const sStr = formatPeriodDate(start);
  const eStr = formatPeriodDate(end);
  if (sStr && eStr) return `${sStr} - ${eStr}`;
  if (sStr) return `${sStr} - `;
  if (eStr) return ` - ${eStr}`;
  return '';
}

// Number formatter with thousand separators and 2 decimals (e.g. 16,836,000.00)
function formatMoney(num) {
  if (num === null || num === undefined || num === '') return '';
  const val = Number(num);
  if (isNaN(val)) return '';
  return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Builds the flat Services Report rows.
 * Returns: { rows }
 */
async function buildServicesReportData(filterQuery = {}) {
  const { tenderId, serviceType, supplierId, from, to } = filterQuery;

  // 1. Identify tenders in scope: either have ServiceRecord items OR category in services scope
  const srvRecordTenderIds = await ServiceRecord.distinct('record_id');
  const categoryCondition = getCategoryFilterForScope('services');
  const scopeCondition = {
    $or: [
      { _id: { $in: srvRecordTenderIds } },
      categoryCondition
    ]
  };

  const recordFilter = { $and: [scopeCondition] };
  if (tenderId && mongoose.Types.ObjectId.isValid(tenderId)) {
    recordFilter.$and.push({ _id: tenderId });
  }

  // Tenders map
  const tenders = await Record.find(recordFilter)
    .populate('awarded_supplier')
    .sort({ tender_number: 1 })
    .lean();

  const tenderMap = {};
  for (const t of tenders) {
    tenderMap[t._id.toString()] = t;
  }
  const allowedTenderIds = tenders.map(t => t._id);

  // 2. Build ServiceRecord filter: must belong to scoped tenders
  const srvFilter = {
    record_id: { $in: allowedTenderIds }
  };
  if (serviceType && serviceType !== 'All') {
    srvFilter.service_type = serviceType;
  }
  if (supplierId && supplierId !== 'All') {
    if (mongoose.Types.ObjectId.isValid(supplierId)) {
      srvFilter.$or = [
        { awarded_supplier: supplierId },
        { awarded_supplier_name: new RegExp(supplierId, 'i') }
      ];
    } else {
      srvFilter.awarded_supplier_name = new RegExp(supplierId, 'i');
    }
  }

  // Date range filter on Awarded Date
  if (from || to) {
    srvFilter.awarded_date = {};
    if (from) srvFilter.awarded_date.$gte = new Date(from);
    if (to) srvFilter.awarded_date.$lte = new Date(`${to}T23:59:59.999Z`);
  }

  const serviceRecords = await ServiceRecord.find(srvFilter)
    .populate('awarded_supplier')
    .populate('record_id')
    .sort({ tender_number: 1, created_at: 1 })
    .lean();

  const reportRows = [];
  let serialNo = 1;

  for (const s of serviceRecords) {
    const parentTender = s.record_id && s.record_id._id ? s.record_id : (tenderMap[s.record_id ? s.record_id.toString() : ''] || {});

    const tenderNo = s.tender_number || parentTender.tender_number || '';
    const desc = s.description || parentTender.description || '';
    const sType = s.service_type || '';
    const openingDate = formatReportDate(parentTender.bid_open_date || parentTender.bidStartDate);

    // Supplier resolution
    let awardedTo = '';
    if (s.awarded_supplier && s.awarded_supplier.name) {
      awardedTo = s.awarded_supplier.name;
    } else if (s.awarded_supplier_name) {
      awardedTo = s.awarded_supplier_name;
    } else if (parentTender.awarded_to) {
      awardedTo = parentTender.awarded_to;
    } else if (parentTender.awarded_supplier && parentTender.awarded_supplier.name) {
      awardedTo = parentTender.awarded_supplier.name;
    }

    const awardedDate = formatReportDate(s.awarded_date || parentTender.approved_date);

    // Price
    const priceRaw = s.awarded_price_ex_vat !== null && s.awarded_price_ex_vat !== undefined
      ? s.awarded_price_ex_vat
      : (s.awarded_price !== null && s.awarded_price !== undefined ? s.awarded_price : null);

    // Contract Period
    const cStart = s.contract_start_date || parentTender.service_agreement_start_date;
    const cEnd = s.contract_end_date || parentTender.service_agreement_end_date;
    const contractPeriod = formatContractPeriod(cStart, cEnd);

    // Performance Bond Expiry Date
    const pbExpiry = formatReportDate(s.performance_bond_expiry || parentTender.performance_bond_expiry || parentTender.bid_validity_period);

    // Note (e.g. "Re-tender 2026/057")
    const note = s.note || '';

    reportRows.push({
      no: serialNo++,
      tenderNo,
      description: desc,
      serviceType: sType,
      tenderOpeningDate: openingDate,
      awardedTo,
      awardedDate,
      awardedPriceExVat: formatMoney(priceRaw),
      awardedPriceExVatRaw: priceRaw,
      contractPeriod,
      performanceBondExpiry: pbExpiry,
      note
    });
  }

  // Sort rows by Tender No ascending
  reportRows.sort((a, b) => a.tenderNo.localeCompare(b.tenderNo));
  // Re-index auto serial no
  reportRows.forEach((r, idx) => {
    r.no = idx + 1;
  });

  return { rows: reportRows };
}

// ─── EXCEL GENERATOR (exceljs) ────────────────────────────────────────────────
async function generateServicesExcel(reportData, metadata = {}) {
  const { rows } = reportData;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = metadata.user || 'CEB Tender Management System';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Services', {
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    },
    views: [{ state: 'frozen', ySplit: 3 }] // Freeze above row 4 (title is 1-2, header is 3)
  });

  // Columns from shared config
  worksheet.columns = SERVICES_REPORT_COLUMNS.map(col => ({
    key: col.key,
    width: col.excelWidth
  }));

  // Row 1: Document Title "Services"
  worksheet.mergeCells(1, 1, 1, SERVICES_REPORT_COLUMNS.length);
  const titleCell = worksheet.getCell(1, 1);
  titleCell.value = 'Services';
  titleCell.font = { bold: true, size: 16, name: 'Calibri', color: { argb: 'FF0F172A' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(1).height = 28;

  // Row 2: Metadata subtitle
  worksheet.mergeCells(2, 1, 2, SERVICES_REPORT_COLUMNS.length);
  const subCell = worksheet.getCell(2, 1);
  const genDateStr = formatReportDate(new Date());
  subCell.value = `Generated: ${genDateStr} | User: ${metadata.user || 'System'}`;
  subCell.font = { size: 9, italic: true, name: 'Calibri', color: { argb: 'FF64748B' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getRow(2).height = 18;

  // Row 3: Single header row
  const headerRow = worksheet.getRow(3);
  headerRow.height = 36;
  SERVICES_REPORT_COLUMNS.forEach((col, idx) => {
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
  let currentExcelRow = 4;

  rows.forEach((r) => {
    const excelRow = worksheet.getRow(currentExcelRow);
    SERVICES_REPORT_COLUMNS.forEach((col, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);

      if (col.key === 'awardedTo' && !r.awardedTo && r.note) {
        // If there's no supplier but there is a note (e.g. "Re-tender 2026/057"), show in Awarded to as italic grey
        cell.value = r.note;
        cell.font = { italic: true, size: 9, name: 'Calibri', color: { argb: 'FF4B5563' } };
      } else if (col.key === 'awardedPriceExVat') {
        cell.value = r.awardedPriceExVatRaw !== null && r.awardedPriceExVatRaw !== undefined ? r.awardedPriceExVatRaw : '';
        cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
      } else {
        cell.value = r[col.key] || '';
        cell.font = { bold: false, size: 9, name: 'Calibri', color: { argb: 'FF000000' } };
      }

      cell.border = {
        top: { style: 'thin', color: { argb: 'FF000000' } },
        left: { style: 'thin', color: { argb: 'FF000000' } },
        bottom: { style: 'thin', color: { argb: 'FF000000' } },
        right: { style: 'thin', color: { argb: 'FF000000' } }
      };

      if (col.key === 'awardedPriceExVat' && r.awardedPriceExVatRaw !== null && r.awardedPriceExVatRaw !== undefined) {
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

  // Apply FULL grid borders across ALL cells (header + all data rows, including blanks and outer frame)
  const lastExcelRow = Math.max(3, currentExcelRow - 1);
  applyFullExcelBorders(worksheet, 3, lastExcelRow, 1, SERVICES_REPORT_COLUMNS.length);

  return await workbook.xlsx.writeBuffer();
}

// ─── PDF GENERATOR (pdfkit, A4 Landscape) ────────────────────────────────────
function generateServicesPdf(reportData, metadata = {}) {
  return new Promise((resolve, reject) => {
    try {
      // Use A4 Landscape (841.89 x 595.28 points)
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 20,
        bufferPages: true,
        info: {
          Title: 'Services',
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

      // Calculate column widths proportional to SERVICES_REPORT_COLUMNS
      const totalPdfWidthConfig = SERVICES_REPORT_COLUMNS.reduce((sum, c) => sum + c.pdfWidth, 0);
      const scale = contentWidth / totalPdfWidthConfig;
      const computedColumns = SERVICES_REPORT_COLUMNS.map(c => ({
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
        // Document Title "Services"
        doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a')
          .text('Services', margin, margin);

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
          doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#000000')
            .text(col.header, curX + 2, headerY + 4, {
              width: col.width - 4,
              align: 'center',
              lineBreak: true
            });
          curX += col.width;
        }

        // Outer header frame - exact 0.5pt line width as cells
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
        // Page break check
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

          let val = r[col.key] || '';
          let isItalicNote = false;

          if (col.key === 'awardedTo' && !r.awardedTo && r.note) {
            val = r.note;
            isItalicNote = true;
          }

          doc.font(isItalicNote ? 'Helvetica-Oblique' : 'Helvetica')
            .fontSize(7.5)
            .fillColor(isItalicNote ? '#4b5563' : '#111827')
            .text(String(val), curX + 2, startY + 6, {
              width: col.width - 4,
              align: col.align,
              ellipsis: true
            });

          curX += col.width;
        });

        startY += rowHeight;
      });

      // Close bottom and side borders of the table on final page
      closePageTableBottom(startY);

      // Page numbers in footer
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

// ─── API HANDLER: GET /api/reports/services ───────────────────────────────────
exports.getServicesReport = async (req, res, next) => {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    const filterQuery = {
      tenderId: req.query.tenderId || '',
      serviceType: req.query.serviceType || '',
      supplierId: req.query.supplierId || '',
      from: req.query.from || '',
      to: req.query.to || ''
    };

    const reportData = await buildServicesReportData(filterQuery);

    const userName = req.user ? (req.user.name || req.user.email) : 'System';
    const metadata = { user: userName };

    // Record audit log for export
    if (format === 'pdf' || format === 'xlsx') {
      const typeStr = format === 'pdf' ? 'PDF' : 'Excel';
      await AuditLog.create({
        user: userName,
        type: 'export',
        message: `Exported Services Report (${typeStr}) with ${reportData.rows.length} rows`,
        ip_address: getClientIp(req),
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req)
      }).catch(err => console.error('AuditLog failed:', err.message));
    }

    if (format === 'xlsx') {
      const excelBuffer = await generateServicesExcel(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Services_Report_${todayStr}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(excelBuffer);
    }

    if (format === 'pdf') {
      const pdfBuffer = await generateServicesPdf(reportData, metadata);
      const todayStr = new Date().toISOString().slice(0, 10);
      const filename = `Services_Report_${todayStr}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdfBuffer);
    }

    // Default: json
    return res.json({
      success: true,
      data: reportData.rows,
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
