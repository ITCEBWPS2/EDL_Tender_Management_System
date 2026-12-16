const path = require('path');
const crypto = require('crypto');
const XLSX = require('xlsx');
const Bidder = require('../models/Bidder');
const Category = require('../models/Category');
const AuditLog = require('../utils/auditLogger');
const {
  parseExcelOrCsv,
  parseDocx,
  parsePdf,
  parsePastedText,
  deduplicateAndEnrichSuppliers
} = require('../utils/supplierImportParser');
const {
  normalizeSupplierName,
  normalizeAreaName,
  isEmailLike,
  isPhoneLike,
  expandAndNormalizePhones,
  checkEmailWithSuggestions,
  cleanCompanyName,
  cleanAddress
} = require('../utils/supplierBookParser');
const {
  loadOptionalReferenceBook,
  analyzeExistingSuppliers
} = require('../utils/supplierRepairHelper');

const ALLOWED_EXT = new Set(['.pdf', '.xlsx', '.xls', '.csv', '.docx']);
const MAX_IMPORT_ROWS = 1000;

exports.previewImport = async (req, res) => {
  try {
    const pastedText = typeof req.body?.pastedText === 'string' ? req.body.pastedText.trim() : '';

    if (!req.file && !pastedText) {
      return res.status(400).json({
        message: 'Please upload a file (.pdf, .xlsx, .xls, .csv, .docx) or paste supplier text.'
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
    let fileType = 'text';

    if (req.file) {
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (!ALLOWED_EXT.has(ext)) {
        return res.status(400).json({
          message: 'Unsupported file type. Allowed formats: PDF, Excel (.xlsx, .xls), CSV, and Word (.docx).'
        });
      }
      fileType = ext.replace('.', '');
      if (ext === '.pdf') {
        parsed = await parsePdf(req.file.buffer);
      } else if (ext === '.docx') {
        parsed = await parseDocx(req.file.buffer, { columnMapping });
      } else {
        parsed = parseExcelOrCsv(req.file.buffer, { sheetName, columnMapping });
      }
    } else {
      parsed = parsePastedText(pastedText);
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
      maxImportRows: MAX_IMPORT_ROWS,
      overRowLimit: suppliers.length > MAX_IMPORT_ROWS,
      detectedCategories: parsed.detectedCategories || [],
      warnings: parsed.warnings || [],
      sheets: parsed.sheets,
      selectedSheet: parsed.selectedSheet,
      detectedColumns: parsed.detectedColumns,
      columnMapping: parsed.columnMapping,
      suppliers
    });
  } catch (err) {
    return res.status(400).json({
      message: err?.message || 'Failed to parse the uploaded supplier data.'
    });
  }
};

exports.confirmImport = async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.suppliers) ? req.body.suppliers : [];
    const fileName = String(req.body?.fileName || 'import');
    const duplicateMode = ['skip', 'update', 'replace'].includes(req.body?.duplicateMode)
      ? req.body.duplicateMode
      : null;

    if (items.length === 0) {
      return res.status(400).json({ message: 'No suppliers selected for import.' });
    }
    if (items.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        message: `Import batch exceeds maximum of ${MAX_IMPORT_ROWS} rows per import (${items.length} selected).`
      });
    }

    let created = 0;
    let merged = 0;
    let skipped = 0;
    const failed = [];
    const importBatchId = crypto.randomUUID();
    const importedAt = new Date();

    for (const item of items) {
      try {
        const name = cleanCompanyName(item.name || '');
        if (!name || name.length < 2 || /^\d{1,4}$/.test(name) || isEmailLike(name) || isPhoneLike(name)) {
          failed.push({
            name: name || '(unnamed)',
            reason: isEmailLike(item.name)
              ? 'Company name cannot be an email address'
              : isPhoneLike(item.name)
                ? 'Company name cannot be a phone number'
                : 'Invalid or missing company name'
          });
          continue;
        }

        const rawPhonesInput = [
          ...(Array.isArray(item.phones) ? item.phones : []),
          item.contactNumber,
          item.contact,
          item.phone,
          ...(Array.isArray(item.additionalPhones) ? item.additionalPhones : [])
        ]
          .filter(Boolean)
          .join('\n');
        const phoneRes = expandAndNormalizePhones(rawPhonesInput);
        const phones = phoneRes.phones;
        const contactNumber = phones[0] || '';
        const additionalPhones = phones.slice(1);

        const faxRaw = item.fax ? String(item.fax).trim() : '';
        const faxRes = faxRaw && faxRaw !== '-' ? expandAndNormalizePhones(faxRaw) : { phones: [] };
        const fax = faxRes.phones[0] || '';

        const rawEmailsInput = [
          ...(Array.isArray(item.emails) ? item.emails : []),
          item.email,
          ...(Array.isArray(item.additionalEmails) ? item.additionalEmails : [])
        ]
          .filter(Boolean)
          .join(', ');
        const emailCheck = checkEmailWithSuggestions(rawEmailsInput);
        const emails = emailCheck.emails;
        const email = emails[0] || '';
        const additionalEmails = emails.slice(1);

        const address = cleanAddress([item.address || '']);
        const categories = Array.isArray(item.categories)
          ? item.categories
              .filter((c) => c && (c.code || c.name))
              .map((c) => ({ code: String(c.code || '').trim(), name: String(c.name || '').trim() }))
          : [];
        const areas = Array.isArray(item.areas)
          ? Array.from(new Set(item.areas.map((a) => normalizeAreaName(a)).filter(Boolean)))
          : [];

        // Locate existing match by existingId or normalizedName
        let existingDoc = null;
        if (item.existingId) {
          existingDoc = await Bidder.findById(item.existingId);
        } else {
          const norm = normalizeSupplierName(name);
          if (norm) {
            existingDoc = await Bidder.findOne({ normalizedName: norm, isActive: { $ne: false } });
          }
        }

        if (existingDoc) {
          const rowAction =
            item.action && item.action !== 'auto'
              ? item.action === 'merge'
                ? 'update'
                : item.action
              : duplicateMode || 'skip';

          if (rowAction === 'skip') {
            skipped += 1;
            continue;
          }

          if (rowAction === 'replace') {
            existingDoc.name = name;
            existingDoc.normalizedName = normalizeSupplierName(name);
            existingDoc.address = address;
            existingDoc.phone = contactNumber;
            existingDoc.contact = contactNumber;
            existingDoc.phones = phones;
            existingDoc.additionalPhones = additionalPhones;
            existingDoc.email = email;
            existingDoc.emails = emails;
            existingDoc.additionalEmails = additionalEmails;
            existingDoc.fax = fax;
            existingDoc.categories = categories;
            existingDoc.areas = areas;
            if (item.registrationNo !== undefined) existingDoc.registrationNo = String(item.registrationNo || '').trim();
            if (item.indexNo !== undefined) existingDoc.indexNo = String(item.indexNo || '').trim();
            if (Array.isArray(item.indexByCategory)) existingDoc.indexByCategory = item.indexByCategory;
            if (item.notes !== undefined) existingDoc.notes = String(item.notes || '').trim();
            if (item.source) existingDoc.source = item.source;
            existingDoc.isImported = true;
            existingDoc.importedAt = importedAt;
            existingDoc.importedBy = req.user?._id || null;
          } else {
            // 'update' mode: preserve non-empty existing primary info, fill missing & union arrays
            if (!existingDoc.phone && contactNumber) existingDoc.phone = contactNumber;
            if (!existingDoc.contact && contactNumber) existingDoc.contact = contactNumber;
            if (!existingDoc.email && email) existingDoc.email = email;
            if (!existingDoc.address && address) existingDoc.address = address;
            if (!existingDoc.fax && fax) existingDoc.fax = fax;
            if (!existingDoc.registrationNo && item.registrationNo) {
              existingDoc.registrationNo = String(item.registrationNo).trim();
            }
            if (!existingDoc.notes && item.notes) {
              existingDoc.notes = String(item.notes).trim();
            }

            const phoneSet = new Set([
              existingDoc.phone,
              existingDoc.contact,
              ...(existingDoc.phones || []),
              ...(existingDoc.additionalPhones || []),
              ...phones
            ].filter(Boolean));
            const mergedPhones = Array.from(phoneSet);
            existingDoc.phones = mergedPhones;
            existingDoc.phone = mergedPhones[0] || '';
            existingDoc.contact = mergedPhones[0] || '';
            existingDoc.additionalPhones = mergedPhones.slice(1);

            const emailSet = new Set([
              existingDoc.email,
              ...(existingDoc.emails || []),
              ...(existingDoc.additionalEmails || []),
              ...emails
            ].map((e) => String(e || '').toLowerCase().trim()).filter(Boolean));
            const mergedEmails = Array.from(emailSet);
            existingDoc.emails = mergedEmails;
            existingDoc.email = mergedEmails[0] || '';
            existingDoc.additionalEmails = mergedEmails.slice(1);

            const catKeys = new Set((existingDoc.categories || []).map((c) => `${c.code}|${c.name}`));
            for (const c of categories) {
              const k = `${c.code}|${c.name}`;
              if (!catKeys.has(k)) {
                catKeys.add(k);
                existingDoc.categories.push(c);
              }
            }

            existingDoc.areas = Array.from(new Set([...(existingDoc.areas || []), ...areas]));

            if (Array.isArray(item.indexByCategory) && item.indexByCategory.length > 0) {
              const existingIdx = existingDoc.indexByCategory || [];
              for (const ic of item.indexByCategory) {
                if (!existingIdx.some((x) => x.categoryCode === ic.categoryCode && x.categoryName === ic.categoryName && x.area === ic.area)) {
                  existingIdx.push(ic);
                }
              }
              existingDoc.indexByCategory = existingIdx;
            }
          }

          await existingDoc.save();
          merged += 1;
        } else {
          await Bidder.create({
            name,
            normalizedName: normalizeSupplierName(name),
            email,
            emails,
            additionalEmails,
            phone: contactNumber,
            contact: contactNumber,
            phones,
            additionalPhones,
            address,
            fax,
            categories,
            areas,
            registrationNo: String(item.registrationNo || '').trim(),
            indexNo: String(item.indexNo || '').trim(),
            indexByCategory: Array.isArray(item.indexByCategory) ? item.indexByCategory : [],
            notes: String(item.notes || '').trim(),
            source: item.source || (item.rawText ? 'registration_book_2026' : 'excel'),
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

    await AuditLog.create({
      user: req.user?.email || req.user?.username || 'admin',
      type: 'SUPPLIERS_IMPORTED',
      message: `Imported suppliers (${fileName}): ${created} inserted, ${merged} updated, ${skipped} skipped, ${failed.length} failed`
    }).catch((err) => console.error('AuditLog error:', err));

    return res.json({
      importBatchId,
      created,
      merged,
      skipped,
      failed,
      insertedCount: created,
      updatedCount: merged,
      skippedCount: skipped,
      failedCount: failed.length,
      failedRows: failed
    });
  } catch (err) {
    next(err);
  }
};

exports.downloadTemplate = (req, res) => {
  const wb = XLSX.utils.book_new();
  const data = [
    [
      'Company Name',
      'Address',
      'Primary Phone',
      'Secondary Phone',
      'Primary Email',
      'Secondary Email',
      'Fax',
      'Category Code',
      'Category Name',
      'Areas',
      'Registration No',
      'Notes'
    ],
    [
      'Marlbo Trading Company',
      'No. 24, Abdul Gaffoor Mw, Colombo 03',
      '+94112576999',
      '+94770188626',
      'marlbo@sltnet.lk',
      'energy@marlbo.net',
      '+94112577872',
      'M-01',
      'MCCB, MCB, ELCB, RCCB & Cutouts',
      '',
      'WPSII-2026-02',
      ''
    ],
    [
      'Rathnasiri Electricals',
      'No. 7/2, Pahalabomiriya, Kaduwela',
      '+94724443286',
      '+94711717973',
      'rathnasirielectrical72@gmail.com',
      '',
      '',
      '',
      'Service Connections',
      'Sri Jayawardenepura, Homagama',
      '',
      ''
    ]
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
      .filter(
        (b) =>
          !b.updated_at ||
          !b.created_at ||
          new Date(b.updated_at).getTime() - new Date(b.created_at).getTime() < 2000
      )
      .map((b) => b._id);

    const result =
      toDelete.length > 0 ? await Bidder.deleteMany({ _id: { $in: toDelete } }) : { deletedCount: 0 };
    return res.json({ deletedCount: result.deletedCount });
  } catch (err) {
    next(err);
  }
};

exports.previewRepair = async (req, res, next) => {
  try {
    const [bidders, refSuppliers] = await Promise.all([
      Bidder.find({}).sort({ name: 1 }).lean(),
      loadOptionalReferenceBook()
    ]);

    const analysis = analyzeExistingSuppliers(bidders, refSuppliers);
    return res.json(analysis);
  } catch (err) {
    next(err);
  }
};

exports.applyRepair = async (req, res, next) => {
  try {
    const repairs = Array.isArray(req.body?.repairs) ? req.body.repairs : [];
    if (repairs.length === 0) {
      return res.status(400).json({ message: 'No repair items provided.' });
    }

    let updated = 0;
    const failed = [];

    for (const item of repairs) {
      try {
        if (!item.id) continue;
        const doc = await Bidder.findById(item.id);
        if (!doc) {
          failed.push({ id: item.id, name: item.name || '', reason: 'Record not found' });
          continue;
        }

        const nextName = cleanCompanyName(item.name || '');
        if (!nextName || nextName.length < 2 || isEmailLike(nextName) || isPhoneLike(nextName)) {
          failed.push({
            id: item.id,
            name: item.name || '',
            reason: 'Company name must be a valid non-email, non-phone company name'
          });
          continue;
        }

        const phoneRes = expandAndNormalizePhones(
          [...(Array.isArray(item.phones) ? item.phones : []), item.contact].filter(Boolean).join('\n')
        );
        const emailRes = checkEmailWithSuggestions(
          [...(Array.isArray(item.emails) ? item.emails : []), item.email].filter(Boolean).join(', ')
        );
        const faxRes = item.fax && item.fax !== '-' ? expandAndNormalizePhones(item.fax) : { phones: [] };

        doc.name = nextName;
        doc.normalizedName = normalizeSupplierName(nextName);
        doc.address = cleanAddress([item.address || '']);
        doc.phones = phoneRes.phones;
        doc.phone = phoneRes.phones[0] || '';
        doc.contact = phoneRes.phones[0] || '';
        doc.additionalPhones = phoneRes.phones.slice(1);
        doc.emails = emailRes.emails;
        doc.email = emailRes.emails[0] || '';
        doc.additionalEmails = emailRes.emails.slice(1);
        if (item.fax !== undefined) doc.fax = faxRes.phones[0] || '';
        if (Array.isArray(item.categories) && item.categories.length > 0) doc.categories = item.categories;
        if (Array.isArray(item.areas) && item.areas.length > 0) doc.areas = item.areas;
        if (item.source) doc.source = item.source;

        await doc.save();
        updated += 1;
      } catch (e) {
        failed.push({ id: item.id, name: item.name || '', reason: e?.message || 'Update failed' });
      }
    }

    await AuditLog.create({
      user: req.user?.email || 'admin',
      type: 'SUPPLIERS_REPAIRED',
      message: `Repaired ${updated} supplier record(s)${failed.length ? `, ${failed.length} failed` : ''}`
    }).catch((err) => console.error('AuditLog error:', err));

    return res.json({ updated, failed });
  } catch (err) {
    next(err);
  }
};
