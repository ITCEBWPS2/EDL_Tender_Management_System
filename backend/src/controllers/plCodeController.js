const XLSX = require('xlsx');
const PlCode = require('../models/PlCode');
const PlImport = require('../models/PlImport');
const { normalizePlCode, formatPlCodeDisplay, PL_CODE_REGEX } = require('../utils/plCodeRule');
const { parsePlFile } = require('../utils/plParsers');
const { normalizeRole } = require('../config/roles');

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPlCodeSearchFilter({ search, category, includeInactive, userRole } = {}) {
  const searchRaw = String(search || '').trim();
  const categoryRaw = String(category || '').trim().toUpperCase();
  const roleKey = normalizeRole(userRole || '');
  const isAdminUser = roleKey === 'admin' || roleKey === 'super_admin';
  const allowInactive = isAdminUser && (includeInactive === true || includeInactive === 'true');

  const filter = allowInactive ? {} : { active: { $ne: false } };
  if (categoryRaw) {
    filter.category = categoryRaw;
  }

  if (searchRaw) {
    const normalizedCodeQuery = normalizePlCode(searchRaw);
    const spacedDisplayQuery = formatPlCodeDisplay(normalizedCodeQuery);
    const escapedRaw = escapeRegex(searchRaw);
    const orClauses = [
      { plCodeDisplay: { $regex: new RegExp(escapedRaw, 'i') } },
      { description: { $regex: new RegExp(escapedRaw, 'i') } },
    ];

    if (normalizedCodeQuery) {
      orClauses.push({ plCode: { $regex: new RegExp(escapeRegex(normalizedCodeQuery), 'i') } });
      if (spacedDisplayQuery && spacedDisplayQuery !== normalizedCodeQuery) {
        orClauses.push({ plCodeDisplay: { $regex: new RegExp(escapeRegex(spacedDisplayQuery), 'i') } });
      }
    }

    const tokens = searchRaw.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      orClauses.push({
        $and: tokens.map((tok) => ({
          description: { $regex: new RegExp(escapeRegex(tok), 'i') },
        })),
      });
    }

    filter.$or = orClauses;
  }

  return filter;
}

exports.buildPlCodeSearchFilter = buildPlCodeSearchFilter;

/**
 * GET /api/pl-codes?search=&category=&page=&limit=&paginated=
 * Search by code or description (case-insensitive, matches with or without spaces).
 */
exports.list = async (req, res, next) => {
  try {
    const searchRaw = String(req.query.search ?? req.query.q ?? '').trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const filter = buildPlCodeSearchFilter({
      search: searchRaw,
      category: req.query.category,
      includeInactive: req.query.includeInactive,
      userRole: req.user?.role,
    });

    if (req.query.paginated === 'true') {
      const skip = (page - 1) * limit;
      const [items, total, latestImport] = await Promise.all([
        PlCode.find(filter).sort({ plCode: 1 }).skip(skip).limit(limit).lean(),
        PlCode.countDocuments(filter),
        PlImport.findOne().sort({ createdAt: -1 }).lean(),
      ]);
      return res.json({
        items,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        latestImport,
      });
    }

    const items = await PlCode.find(filter).sort({ plCode: 1 }).limit(limit).lean();
    res.json(items);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pl-codes/imports
 */
exports.imports = async (req, res, next) => {
  try {
    const history = await PlImport.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json(history);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pl-codes/:plCode
 */
exports.getOne = async (req, res, next) => {
  try {
    const code = normalizePlCode(req.params.plCode);
    if (!code) {
      return res.status(400).json({ message: 'PL Code is required' });
    }
    const roleKey = normalizeRole(req.user?.role || '');
    const isAdminUser = roleKey === 'admin' || roleKey === 'super_admin';
    const allowInactive = isAdminUser && req.query.includeInactive === 'true';
    const query = allowInactive ? { plCode: code } : { plCode: code, active: { $ne: false } };
    const item = await PlCode.findOne(query).lean();
    if (!item) {
      return res.status(404).json({ message: 'PL Code not found' });
    }
    res.json(item);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/pl-codes (Admin / Super Admin)
 */
exports.upsert = async (req, res, next) => {
  try {
    const code = normalizePlCode(req.body.plCode || req.params.plCode);
    if (!code || !PL_CODE_REGEX.test(code)) {
      return res.status(400).json({ message: 'Valid PL Code (e.g. A02122) is required' });
    }
    const display = (req.body.plCodeDisplay || formatPlCodeDisplay(code)).trim();
    const category = (req.body.category || code.charAt(0)).trim().toUpperCase();
    const priceNum =
      req.body.price !== undefined && req.body.price !== null && req.body.price !== ''
        ? Number(req.body.price)
        : null;
    const yearNum =
      req.body.priceListYear !== undefined && req.body.priceListYear !== null && req.body.priceListYear !== ''
        ? Number(req.body.priceListYear)
        : null;

    const doc = await PlCode.findOneAndUpdate(
      { plCode: code },
      {
        $set: {
          plCode: code,
          plCodeDisplay: display,
          category,
          description: (req.body.description || '').trim(),
          unit: (req.body.unit || '').trim(),
          price: Number.isFinite(priceNum) ? priceNum : null,
          ...(Number.isFinite(yearNum) ? { priceListYear: yearNum } : {}),
          active: req.body.active !== false,
        },
      },
      { new: true, upsert: true }
    ).lean();

    res.json(doc);
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/pl-codes/:plCode (Soft deactivate)
 */
exports.deactivate = async (req, res, next) => {
  try {
    const code = normalizePlCode(req.params.plCode);
    if (!code) {
      return res.status(400).json({ message: 'PL Code is required' });
    }
    const doc = await PlCode.findOneAndUpdate(
      { plCode: code },
      { $set: { active: false } },
      { new: true }
    ).lean();
    if (!doc) {
      return res.status(404).json({ message: 'PL Code not found' });
    }
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pl-codes/import/template
 * Download pl_code_import_template.xlsx
 */
exports.downloadTemplate = async (req, res, next) => {
  try {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['PL Code', 'Description', 'Unit', 'Price'],
      ['A02122', 'Poles - R.C. 8.3 m 500kg', 'No.', 66977.0],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'PL Codes');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="pl_code_import_template.xlsx"'
    );
    res.send(buf);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/pl-codes/import/preview
 * Multipart file upload (PDF, Excel, CSV, Word); validates signature, parses rows, compares with DB.
 */
exports.importPreview = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: 'File is required' });
    }

    const year = parseInt(req.body.year, 10) || new Date().getFullYear();
    const parsed = await parsePlFile(req.file.buffer, req.file.originalname);

    const existingDocs = await PlCode.find(
      { plCode: { $in: parsed.rows.map((r) => r.plCode) } },
      { plCode: 1, description: 1, unit: 1, price: 1 }
    ).lean();
    const existingMap = new Map(existingDocs.map((d) => [d.plCode, d]));

    let newCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;
    let warningCount = 0;

    const rows = parsed.rows.map((row) => {
      const existing = existingMap.get(row.plCode);
      let status = 'Unchanged';
      if (row.warning) {
        status = 'Warning';
        warningCount += 1;
      } else if (!existing) {
        status = 'New';
        newCount += 1;
      } else if (
        existing.description !== row.description ||
        existing.unit !== row.unit ||
        Number(existing.price) !== Number(row.price)
      ) {
        status = 'Updated';
        updatedCount += 1;
      } else {
        unchangedCount += 1;
      }

      return {
        ...row,
        status,
      };
    });

    res.json({
      fileName: req.file.originalname,
      fileType: parsed.fileType,
      year,
      summary: {
        totalRows: rows.length,
        created: newCount,
        updated: updatedCount,
        unchanged: unchangedCount,
        warnings: warningCount,
        skipped: parsed.skipped,
      },
      rows,
    });
  } catch (err) {
    console.error('[plCodeController.importPreview]', err);
    const status = err.statusCode || 500;
    return res.status(status).json({
      message: err.message || 'Failed to parse uploaded file',
    });
  }
};

/**
 * POST /api/pl-codes/import/confirm
 * Re-validates rows, bulk-upserts into PlCode, and records PlImport log.
 */
exports.importConfirm = async (req, res, next) => {
  try {
    const fileName = String(req.body.fileName || 'price-list.pdf').trim();
    const year = parseInt(req.body.year, 10) || new Date().getFullYear();
    const inputRows = Array.isArray(req.body.rows) ? req.body.rows : [];

    if (inputRows.length === 0) {
      return res.status(400).json({ message: 'No rows provided to import' });
    }

    const validOps = [];
    let skipped = 0;
    const seen = new Set();

    for (const raw of inputRows) {
      const code = normalizePlCode(raw.plCode);
      if (!PL_CODE_REGEX.test(code)) {
        skipped += 1;
        continue;
      }
      if (seen.has(code)) continue;
      seen.add(code);

      const priceNum = Number(raw.price);
      validOps.push({
        updateOne: {
          filter: { plCode: code },
          update: {
            $set: {
              plCode: code,
              plCodeDisplay: formatPlCodeDisplay(code),
              category: code.charAt(0),
              description: String(raw.description || '').trim() || formatPlCodeDisplay(code),
              unit: String(raw.unit || '').trim(),
              price: Number.isFinite(priceNum) ? priceNum : null,
              priceListYear: year,
              active: true,
            },
          },
          upsert: true,
        },
      });
    }

    if (validOps.length === 0) {
      return res.status(400).json({ message: 'No valid PL Code rows to import' });
    }

    const bulkRes = await PlCode.bulkWrite(validOps, { ordered: false });
    const created = bulkRes.upsertedCount || 0;
    const updated = bulkRes.modifiedCount || 0;
    const unchanged = Math.max(0, validOps.length - created - updated);

    const uploadedBy = req.user?.username || req.user?.name || req.user?.email || 'admin';
    const importLog = await PlImport.create({
      fileName,
      year,
      uploadedBy,
      totalRows: validOps.length,
      created,
      updated,
      unchanged,
      skipped,
    });

    res.json({
      message: 'PL Codes imported successfully',
      importLog,
      created,
      updated,
      unchanged,
      skipped,
    });
  } catch (err) {
    next(err);
  }
};
