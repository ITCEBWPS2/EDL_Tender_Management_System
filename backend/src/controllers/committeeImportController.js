const path = require('path');
const crypto = require('crypto');
const XLSX = require('xlsx');
const Committee = require('../models/Committee');
const Staff = require('../models/Staff');
const AuditLog = require('../utils/auditLogger');
const {
  normalizeCommitteeNumber,
  matchStaffMember,
  parseCommitteeExcel
} = require('../utils/committeeImportParser');

const ALLOWED_EXT = new Set(['.xlsx', '.xls', '.csv']);

exports.downloadTemplate = (req, res) => {
  const wb = XLSX.utils.book_new();
  const data = [
    ['', '', '', '', '', 'Pending TEC Report'],
    ['Tender Number', 'Other', 'TEC Chairman', 'Member 1', 'Member 2 (Acc Assistant)'],
    ['WPSII/T/2026/001', '', 'Eng. K.A.N. Jayantha', 'Eng. A.L.A. Dilrukshi', 'Mrs. K.A.D.S. Gayani'],
    ['WPSII/Q/2026/015', 'Ms. J.H.S. Udayangani', 'Eng. B.T. Hemamali', 'Eng. C. Kandage', 'Mr. R.M.S.H. Rathnayake']
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Pending TEC');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="Committee_Import_Template.xlsx"');
  return res.send(buf);
};

exports.previewImport = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload an Excel or CSV file (.xlsx, .xls, .csv).' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return res.status(400).json({ message: 'Unsupported file type. Allowed: .xlsx, .xls, .csv' });
    }

    const sheetName = req.body?.sheet || undefined;
    let columnMapping;
    let staffMapping = {};
    if (req.body?.columnMapping) {
      try {
        columnMapping = typeof req.body.columnMapping === 'string' ? JSON.parse(req.body.columnMapping) : req.body.columnMapping;
      } catch {
        columnMapping = undefined;
      }
    }
    if (req.body?.staffMapping) {
      try {
        staffMapping = typeof req.body.staffMapping === 'string' ? JSON.parse(req.body.staffMapping) : req.body.staffMapping;
      } catch {
        staffMapping = {};
      }
    }

    const parsed = parseCommitteeExcel(req.file.buffer, { sheetName, columnMapping });
    const [staffList, existingCommittees] = await Promise.all([
      Staff.find({ isActive: { $ne: false } }).lean(),
      Committee.find({}).lean()
    ]);

    const staffById = new Map(staffList.map((s) => [String(s._id), s]));
    const existingByNumber = new Map(
      existingCommittees.map((c) => [String(c.committee_number || '').trim().toUpperCase(), c])
    );

    // Collect distinct member strings
    const nameCountMap = new Map();
    for (const r of parsed.rawRows) {
      [r.chairmanRaw, r.member1Raw, r.member2Raw, r.member3Raw].forEach((n) => {
        const s = String(n || '').trim();
        if (s) nameCountMap.set(s, (nameCountMap.get(s) || 0) + 1);
      });
    }

    const distinctNames = [];
    const resolvedByRaw = new Map();
    for (const [rawName, count] of nameCountMap.entries()) {
      const overrideId = staffMapping[rawName];
      if (overrideId === 'SKIP') {
        distinctNames.push({ rawName, count, staffId: null, staffName: '', confidence: 'Skipped' });
        resolvedByRaw.set(rawName, null);
      } else if (overrideId && staffById.has(String(overrideId))) {
        const st = staffById.get(String(overrideId));
        distinctNames.push({ rawName, count, staffId: String(st._id), staffName: st.name, confidence: 'High' });
        resolvedByRaw.set(rawName, st);
      } else {
        const m = matchStaffMember(rawName, staffList);
        distinctNames.push({ rawName, count, staffId: m.staffId, staffName: m.staffName, confidence: m.confidence });
        resolvedByRaw.set(rawName, m.staffId ? staffById.get(m.staffId) : null);
      }
    }

    // Build committee preview rows
    const committees = [];
    const seenNumbers = new Map();

    for (let i = 0; i < parsed.rawRows.length; i += 1) {
      const r = parsed.rawRows[i];
      const numRes = normalizeCommitteeNumber(r.committeeNumberRaw);
      const ch = resolvedByRaw.get(r.chairmanRaw) || null;
      const m1 = resolvedByRaw.get(r.member1Raw) || null;
      const m2 = resolvedByRaw.get(r.member2Raw) || null;
      const m3 = resolvedByRaw.get(r.member3Raw) || null;

      const hasAnyRawMember = Boolean(r.chairmanRaw || r.member1Raw || r.member2Raw || r.member3Raw);
      const issues = [];
      let status = 'ready';

      if (!numRes.valid) {
        status = 'skipped';
        issues.push(numRes.reason || 'Invalid number');
      } else if (!hasAnyRawMember) {
        status = 'skipped';
        issues.push('No members');
      } else {
        if (!ch || !m1 || !m2) {
          status = 'attention';
          issues.push('Incomplete required members');
        }
        const ids = [ch, m1, m2, m3].filter(Boolean).map((s) => String(s._id));
        if (new Set(ids).size !== ids.length) {
          status = 'attention';
          issues.push('Same staff member selected twice');
        }
      }

      const upperNum = numRes.value.toUpperCase();
      if (numRes.valid && existingByNumber.has(upperNum)) {
        status = 'exists';
      }

      const rowObj = {
        tempId: `c-${i + 1}`,
        rowNumber: r.rowNumber,
        committeeNumber: numRes.value || r.committeeNumberRaw,
        originalNumber: numRes.original,
        autoFixed: numRes.autoFixed,
        chairmanId: ch ? String(ch._id) : '',
        chairmanName: ch ? ch.name : r.chairmanRaw,
        member1Id: m1 ? String(m1._id) : '',
        member1Name: m1 ? m1.name : r.member1Raw,
        member2Id: m2 ? String(m2._id) : '',
        member2Name: m2 ? m2.name : r.member2Raw,
        member3Id: m3 ? String(m3._id) : '',
        member3Name: m3 ? m3.name : r.member3Raw,
        status,
        existingId: existingByNumber.get(upperNum)?._id ? String(existingByNumber.get(upperNum)._id) : undefined,
        issues
      };

      if (numRes.valid) {
        if (seenNumbers.has(upperNum)) {
          const prev = seenNumbers.get(upperNum);
          prev.status = 'attention';
          if (!prev.issues.includes('Duplicate - conflict')) prev.issues.push('Duplicate - conflict');
          rowObj.status = 'attention';
          rowObj.issues.push('Duplicate - conflict');
        } else {
          seenNumbers.set(upperNum, rowObj);
        }
      }

      committees.push(rowObj);
    }

    const counts = {
      totalRows: committees.length,
      ready: committees.filter((c) => c.status === 'ready').length,
      attention: committees.filter((c) => c.status === 'attention').length,
      skipped: committees.filter((c) => c.status === 'skipped').length,
      exists: committees.filter((c) => c.status === 'exists').length,
      autoFixed: committees.filter((c) => c.autoFixed).length,
      unmatchedNames: distinctNames.filter((d) => d.confidence === 'Not found').length
    };

    return res.json({
      fileType: ext.replace('.', ''),
      sheets: parsed.sheets,
      selectedSheet: parsed.selectedSheet,
      headerRow: parsed.headerRow,
      detectedColumns: parsed.detectedColumns,
      columnMapping: parsed.columnMapping,
      distinctNames,
      committees,
      counts,
      warnings: []
    });
  } catch (err) {
    return res.status(400).json({ message: err?.message || 'Failed to parse committee file.' });
  }
};

exports.confirmImport = async (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.committees) ? req.body.committees : [];
    const defaultStatus = req.body?.status || 'Active';
    const fileName = String(req.body?.fileName || 'committee_import');

    if (items.length === 0) {
      return res.status(400).json({ message: 'No committees selected for import.' });
    }

    const staffList = await Staff.find({}).lean();
    const staffById = new Map(staffList.map((s) => [String(s._id), s]));
    const importBatchId = crypto.randomUUID();
    const importedAt = new Date();

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const failed = [];

    for (const item of items) {
      try {
        const numRes = normalizeCommitteeNumber(item.committeeNumber);
        if (!numRes.valid) {
          failed.push({ committeeNumber: item.committeeNumber || '(empty)', reason: 'Invalid committee number' });
          continue;
        }

        const ch = staffById.get(String(item.chairmanId || ''));
        const m1 = staffById.get(String(item.member1Id || ''));
        const m2 = staffById.get(String(item.member2Id || ''));
        const m3 = item.member3Id ? staffById.get(String(item.member3Id)) : null;

        if (!ch || !m1 || !m2) {
          failed.push({ committeeNumber: numRes.value, reason: 'Chairman, Member 1, and Member 2 are required' });
          continue;
        }

        const ids = [ch._id, m1._id, m2._id, m3?._id].filter(Boolean).map(String);
        if (new Set(ids).size !== ids.length) {
          failed.push({ committeeNumber: numRes.value, reason: 'Same staff member selected twice' });
          continue;
        }

        const existing = await Committee.findOne({ committee_number: numRes.value });
        if (existing) {
          if (item.action !== 'update') {
            skipped += 1;
            continue;
          }
          existing.member1 = ch.name;
          existing.member1_staff_id = ch._id;
          existing.member2 = m1.name;
          existing.member2_staff_id = m1._id;
          existing.member3 = m2.name;
          existing.member3_staff_id = m2._id;
          existing.member4 = m3 ? m3.name : '';
          existing.member4_staff_id = m3 ? m3._id : null;
          existing.status = defaultStatus;
          await existing.save();
          updated += 1;
        } else {
          await Committee.create({
            committee_number: numRes.value,
            member1: ch.name,
            member1_staff_id: ch._id,
            member2: m1.name,
            member2_staff_id: m1._id,
            member3: m2.name,
            member3_staff_id: m2._id,
            member4: m3 ? m3.name : '',
            member4_staff_id: m3 ? m3._id : null,
            status: defaultStatus,
            created_by: req.user?._id || null,
            importBatchId,
            importedAt,
            importedBy: req.user?._id || null
          });
          created += 1;
        }
      } catch (rowErr) {
        failed.push({ committeeNumber: item.committeeNumber || '(unknown)', reason: rowErr?.message || 'Save failed' });
      }
    }

    try {
      await AuditLog.create({
        action: 'COMMITTEE_BULK_IMPORT',
        userId: req.user?._id || null,
        username: req.user?.username || req.user?.email || 'user',
        details: { fileName, created, updated, skipped, failedCount: failed.length }
      });
    } catch {
      // Non-blocking audit log
    }

    return res.json({ importBatchId, created, updated, skipped, failed });
  } catch (err) {
    next(err);
  }
};

exports.undoImport = async (req, res, next) => {
  try {
    const { importBatchId } = req.body || {};
    if (!importBatchId) {
      return res.status(400).json({ message: 'importBatchId is required.' });
    }
    const candidates = await Committee.find({ importBatchId }).lean();
    const toDelete = candidates
      .filter((c) => !c.updated_at || !c.created_at || new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() < 2000)
      .map((c) => c._id);

    const result = toDelete.length > 0 ? await Committee.deleteMany({ _id: { $in: toDelete } }) : { deletedCount: 0 };
    return res.json({ deletedCount: result.deletedCount });
  } catch (err) {
    next(err);
  }
};
