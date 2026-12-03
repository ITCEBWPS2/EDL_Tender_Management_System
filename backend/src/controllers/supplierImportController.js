const path = require('path');
const crypto = require('crypto');
const XLSX = require('xlsx');
const Bidder = require('../models/Bidder');
const Category = require('../models/Category');
const AuditLog = require('../utils/auditLogger');
const { normalizeSriLankanPhone } = require('../utils/phone');
const {
  parseExcelOrCsv,
  parseDocx,
  parsePdf,
  deduplicateAndEnrichSuppliers
} = require('../utils/supplierImportParser');

const ALLOWED_EXT = new Set(['.pdf', '.xlsx', '.xls', '.csv', '.docx']);

exports.previewImport = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a file (.pdf, .xlsx, .xls, .csv, .docx).' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return res.status(400).json({
        message: 'Unsupported file type. Allowed formats: PDF, Excel (.xlsx, .xls), CSV, and Word (.docx).'
      });
    }

    const sheetName = req.body?.sheet || undefined;
    let columnMapping;
    if (req.body?.columnMapping) {
      try {
        columnMapping =
          typeof req.body.columnMapping === 'string'
            ? JSON.parse(req.body.columnMapping)
            : req.body.columnMapping;
      } catch {
        columnMapping = undefined;
      }
    }

    let parsed;
    let fileType = ext.replace('.', '');
    if (ext === '.pdf') {
      parsed = await parsePdf(req.file.buffer);
    } else if (ext === '.docx') {
      parsed = await parseDocx(req.file.buffer, { columnMapping });
    } else {
      parsed = parseExcelOrCsv(req.file.buffer, { sheetName, columnMapping });
    }

    const [existingBidders, existingCategories] = await Promise.all([
      Bidder.find({}).lean(),
      Category.find({}).lean()
    ]);

    const suppliers = deduplicateAndEnrichSuppliers(
      parsed.suppliers,
      existingBidders,
      existingCategories
    );

    const newCount = suppliers.filter((s) => s.status === 'new').length;
    const existingCount = suppliers.filter((s) => s.status === 'exists').length;
    const attentionCount = suppliers.filter((s) => s.issues && s.issues.length > 0).length;

    return res.json({
      fileType,
      totalParsed: parsed.suppliers.length,
      uniqueSuppliers: suppliers.length,
      newCount,
      existingCount,
      attentionCount,
      warnings: parsed.warnings || [],
      sheets: parsed.sheets,
      selectedSheet: parsed.selectedSheet,
      detectedColumns: parsed.detectedColumns,
      columnMapping: parsed.columnMapping,
      suppliers
    });
  } catch (err) {
    return res.status(400).json({
      message: err?.message || 'Failed to parse the uploaded file.'
    });
  }
};

exports.confirmImport = async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.suppliers) ? req.body.suppliers : [];
    const fileName = String(req.body?.fileName || 'import');
    if (items.length === 0) {
      return res.status(400).json({ message: 'No suppliers selected for import.' });
    }

    let created = 0;
    let merged = 0;
    let skipped = 0;
    const failed = [];
    const importBatchId = crypto.randomUUID();
    const importedAt = new Date();

    for (const item of items) {
      try {
        const name = String(item.name || '').trim();
        if (!name || /^\d{1,3}$/.test(name) || /^[\d\W]+$/.test(name)) {
          failed.push({ name: name || '(unnamed)', reason: 'Invalid company name (cannot be empty or only a number)' });
          continue;
        }

        const phoneNorm = normalizeSriLankanPhone(item.contactNumber);
        const contactNumber = phoneNorm.status === 'valid' || phoneNorm.status === 'foreign' ? phoneNorm.value : '';
        const faxNorm = normalizeSriLankanPhone(item.fax);
        const fax = faxNorm.status === 'valid' || faxNorm.status === 'foreign' ? faxNorm.value : '';

        const additionalPhones = Array.isArray(item.additionalPhones)
          ? item.additionalPhones
              .map((p) => normalizeSriLankanPhone(p))
              .filter((r) => r.status === 'valid' || r.status === 'foreign')
              .map((r) => r.value)
          : [];

        const email = String(item.email || '').toLowerCase().trim();
        const additionalEmails = Array.isArray(item.additionalEmails)
          ? item.additionalEmails.map((e) => String(e || '').toLowerCase().trim()).filter(Boolean)
          : [];

        if (item.status === 'exists') {
          if (item.action !== 'merge' || !item.existingId) {
            skipped += 1;
            continue;
          }
          const existing = await Bidder.findById(item.existingId);
          if (!existing) {
            failed.push({ name, reason: 'Existing supplier not found' });
            continue;
          }

          if (!existing.phone && contactNumber) existing.phone = contactNumber;
          if (!existing.contact && contactNumber) existing.contact = contactNumber;
          if (!existing.email && email) existing.email = email;
          if (!existing.address && item.address) existing.address = String(item.address).trim();
          if (!existing.fax && fax) existing.fax = fax;

          const phoneSet = new Set([...(existing.additionalPhones || []), ...additionalPhones]);
          if (contactNumber && existing.phone && contactNumber !== existing.phone) {
            phoneSet.add(contactNumber);
          }
          existing.additionalPhones = Array.from(phoneSet);

          const emailSet = new Set([...(existing.additionalEmails || []), ...additionalEmails]);
          if (email && existing.email && email !== existing.email) {
            emailSet.add(email);
          }
          existing.additionalEmails = Array.from(emailSet);

          const catKeys = new Set((existing.categories || []).map((c) => `${c.code}|${c.name}`));
          for (const c of item.categories || []) {
            const k = `${c.code || ''}|${c.name || ''}`;
            if (!catKeys.has(k)) {
              catKeys.add(k);
              existing.categories.push({ code: c.code || '', name: c.name || '' });
            }
          }

          const areaSet = new Set([...(existing.areas || []), ...(item.areas || [])]);
          existing.areas = Array.from(areaSet);

          await existing.save();
          merged += 1;
        } else {
          await Bidder.create({
            name,
            email,
            phone: contactNumber,
            contact: contactNumber,
            address: String(item.address || '').trim(),
            additionalPhones,
            additionalEmails,
            fax,
            categories: Array.isArray(item.categories) ? item.categories : [],
            areas: Array.isArray(item.areas) ? item.areas : [],
            isImported: true,
            importBatchId,
            importedAt,
            importedBy: req.user?._id || null,
            createdBy: req.user?._id || null
          });
          created += 1;
        }
      } catch (rowErr) {
        failed.push({ name: item.name || '(unknown)', reason: rowErr?.message || 'Save failed' });
      }
    }

    try {
      await AuditLog.create({
        action: 'SUPPLIER_BULK_IMPORT',
        userId: req.user?._id || null,
        username: req.user?.username || req.user?.email || 'super_admin',
        details: { fileName, created, merged, skipped, failedCount: failed.length }
      });
    } catch {
      // Non-blocking audit log
    }

    return res.json({ importBatchId, created, merged, skipped, failed });
  } catch (err) {
    next(err);
  }
};

exports.downloadTemplate = (req, res) => {
  const wb = XLSX.utils.book_new();
  const data = [
    ['Company Name', 'Email', 'Contact No', 'Address', 'Fax', 'Category', 'Area'],
    ['Marlbo Trading Company', 'info@marlbo.lk', '011 2576999', 'No. 24, Galle Road, Colombo 03', '011 2576998', 'M-01 MCCB, MCB', 'Homagama'],
    ['Rotax (Pvt) Ltd', 'sales@rotax.lk', '077 0188626', 'No. 15, Kandy Road, Kadawatha', '-', 'M-02 Cables', 'Horana']
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Suppliers');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="Supplier_Import_Template.xlsx"');
  return res.send(buf);
};

exports.undoImport = async (req, res, next) => {
  try {
    const { importBatchId } = req.body || {};
    if (!importBatchId) {
      return res.status(400).json({ message: 'importBatchId is required.' });
    }
    const candidates = await Bidder.find({ importBatchId }).lean();
    const toDelete = candidates
      .filter((b) => !b.updated_at || !b.created_at || new Date(b.updated_at).getTime() - new Date(b.created_at).getTime() < 2000)
      .map((b) => b._id);

    const result = toDelete.length > 0 ? await Bidder.deleteMany({ _id: { $in: toDelete } }) : { deletedCount: 0 };
    return res.json({ deletedCount: result.deletedCount });
  } catch (err) {
    next(err);
  }
};
