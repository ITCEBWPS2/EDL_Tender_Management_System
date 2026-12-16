const mongoose = require('mongoose');
const Bidder = require('../models/Bidder');
const Record = require('../models/Record');
const AuditLog = require('../utils/auditLogger');
const {
  normalizeSupplierName,
  normalizeAreaName,
  expandAndNormalizePhones,
  checkEmailWithSuggestions,
  parseCategoryHeader,
  cleanCompanyName,
  cleanAddress
} = require('../utils/supplierBookParser');

const formatBidder = (bidder) => {
  if (!bidder) return null;

  const id = bidder._id.toString();
  const phones = Array.from(
    new Set(
      [
        bidder.phone,
        bidder.contact,
        ...(bidder.phones || []),
        ...(bidder.additionalPhones || [])
      ]
        .map((p) => String(p || '').trim())
        .filter(Boolean)
    )
  );
  const emails = Array.from(
    new Set(
      [bidder.email, ...(bidder.emails || []), ...(bidder.additionalEmails || [])]
        .map((e) => String(e || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );

  return {
    _id: id,
    id,
    name: bidder.name || '',
    normalizedName: bidder.normalizedName || normalizeSupplierName(bidder.name || ''),
    email: emails[0] || bidder.email || '',
    emails,
    additionalEmails: emails.slice(1),
    address: bidder.address || '',
    contact: phones[0] || bidder.contact || '',
    phone: phones[0] || bidder.phone || bidder.contact || '',
    phones,
    additionalPhones: phones.slice(1),
    fax: bidder.fax || '',
    categories: Array.isArray(bidder.categories) ? bidder.categories : [],
    areas: Array.isArray(bidder.areas) ? bidder.areas : [],
    registrationNo: bidder.registrationNo || '',
    indexNo: bidder.indexNo || '',
    indexByCategory: Array.isArray(bidder.indexByCategory) ? bidder.indexByCategory : [],
    source: bidder.source || (bidder.isImported ? 'registration_book_2026' : 'manual'),
    notes: bidder.notes || '',
    isActive: bidder.isActive !== false,
    isImported: !!bidder.isImported,
    lastUsedAt: bidder.lastUsedAt || null,
    createdAt: bidder.created_at,
    updatedAt: bidder.updated_at
  };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function normalizePayloadArrays(body) {
  const rawPhones = [
    ...(Array.isArray(body.phones) ? body.phones : []),
    body.phone,
    body.contact,
    ...(Array.isArray(body.additionalPhones) ? body.additionalPhones : [])
  ]
    .filter(Boolean)
    .join('\n');
  const phoneRes = expandAndNormalizePhones(rawPhones);
  const phones = Array.from(
    new Set([
      ...phoneRes.phones,
      ...(Array.isArray(body.phones) ? body.phones : [])
        .map((p) => String(p || '').trim())
        .filter(Boolean)
    ])
  ).filter((p) => !phoneRes.invalidPhones.some((inv) => inv.note === p));

  const rawEmails = [
    ...(Array.isArray(body.emails) ? body.emails : []),
    body.email,
    ...(Array.isArray(body.additionalEmails) ? body.additionalEmails : [])
  ]
    .filter(Boolean)
    .join(', ');
  const emailRes = checkEmailWithSuggestions(rawEmails);
  const emails = emailRes.emails;

  const faxRaw = body.fax ? String(body.fax).trim() : '';
  const faxRes = faxRaw && faxRaw !== '-' ? expandAndNormalizePhones(faxRaw) : { phones: [] };
  const fax = faxRes.phones[0] || faxRaw;

  let categories = undefined;
  if (Array.isArray(body.categories)) {
    const seen = new Set();
    categories = [];
    for (const c of body.categories) {
      if (!c) continue;
      if (typeof c === 'string') {
        const parsed = parseCategoryHeader(c);
        if (parsed) {
          const k = `${parsed.code}|${parsed.name}`;
          if (!seen.has(k)) {
            seen.add(k);
            categories.push(parsed);
          }
        }
      } else {
        const code = String(c.code || '').trim().toUpperCase();
        const name = String(c.name || '').trim();
        if (code || name) {
          const k = `${code}|${name || code}`;
          if (!seen.has(k)) {
            seen.add(k);
            categories.push({ code, name: name || code });
          }
        }
      }
    }
  }

  let areas = undefined;
  if (Array.isArray(body.areas)) {
    areas = Array.from(
      new Set(body.areas.map((a) => normalizeAreaName(a)).filter(Boolean))
    );
  }

  return { phones, emails, fax, categories, areas };
}

exports.list = async (req, res, next) => {
  try {
    const query = { isActive: { $ne: false } };
    const andClauses = [];

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const compactDigits = search.replace(/[\s\-().]/g, '');
      const altPhonePatterns = [];
      if (/^0\d{2,}$/.test(compactDigits)) {
        altPhonePatterns.push(new RegExp(escapeRegex(`+94${compactDigits.slice(1)}`), 'i'));
        altPhonePatterns.push(new RegExp(escapeRegex(compactDigits), 'i'));
      } else if (/^\+94\d{2,}$/.test(compactDigits)) {
        altPhonePatterns.push(new RegExp(escapeRegex(compactDigits), 'i'));
        altPhonePatterns.push(new RegExp(escapeRegex(`0${compactDigits.slice(3)}`), 'i'));
      } else if (/^\d{4,}$/.test(compactDigits)) {
        altPhonePatterns.push(new RegExp(escapeRegex(compactDigits), 'i'));
      }
      andClauses.push({
        $or: [
          { name: regex },
          { normalizedName: regex },
          { address: regex },
          { email: regex },
          { emails: regex },
          { additionalEmails: regex },
          { phone: regex },
          { phones: regex },
          { contact: regex },
          { additionalPhones: regex },
          ...altPhonePatterns.flatMap((pr) => [{ phone: pr }, { phones: pr }, { contact: pr }]),
          { registrationNo: regex },
          { 'categories.code': regex },
          { 'categories.name': regex },
          { areas: regex }
        ]
      });
    }

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    if (category) {
      const catRegex = new RegExp(escapeRegex(category), 'i');
      andClauses.push({
        $or: [{ 'categories.code': catRegex }, { 'categories.name': catRegex }]
      });
    }

    const area = typeof req.query.area === 'string' ? req.query.area.trim() : '';
    if (area) {
      andClauses.push({ areas: new RegExp(escapeRegex(area), 'i') });
    }

    if (andClauses.length > 0) {
      query.$and = andClauses;
    }

    let cursor = Bidder.find(query).sort({ lastUsedAt: -1, name: 1, created_at: -1 });
    if (req.query.limit !== undefined) {
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 1000);
      cursor = cursor.limit(limit);
    }

    const bidders = await cursor;
    res.json(bidders.map(formatBidder));
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const name = cleanCompanyName(req.body.name || '');
    const address = cleanAddress([req.body.address || '']);
    const searchKey =
      typeof Bidder.buildSearchKey === 'function' ? Bidder.buildSearchKey(name, address) : '';
    const normName = normalizeSupplierName(name);

    if (searchKey || normName) {
      const existing = await Bidder.findOne({
        isActive: { $ne: false },
        $or: [
          ...(searchKey ? [{ searchKey }] : []),
          ...(normName ? [{ normalizedName: normName }] : [])
        ]
      });
      if (existing) {
        return res.status(200).json({ ...formatBidder(existing), duplicate: true });
      }
    }

    const { phones, emails, fax, categories, areas } = normalizePayloadArrays(req.body);

    const bidder = await Bidder.create({
      name,
      normalizedName: normName,
      email: emails[0] || '',
      emails,
      additionalEmails: emails.slice(1),
      address,
      contact: phones[0] || '',
      phone: phones[0] || '',
      phones,
      additionalPhones: phones.slice(1),
      fax,
      categories: categories || [],
      areas: areas || [],
      registrationNo: String(req.body.registrationNo || '').trim(),
      notes: String(req.body.notes || '').trim(),
      source: req.body.source || 'manual',
      createdBy: req.user?._id || req.user?.id || null
    });

    const item = formatBidder(bidder);

    await AuditLog.create({
      user: req.user?.email,
      type: 'create:bidder',
      message: `Created bidder ${item.name}`
    }).catch((err) => console.error('AuditLog error:', err));

    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Not found' });
    }

    const bidder = await Bidder.findById(req.params.id);
    if (!bidder) {
      return res.status(404).json({ message: 'Not found' });
    }

    res.json(formatBidder(bidder));
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Not found' });
    }

    const bidder = await Bidder.findById(req.params.id);
    if (!bidder) {
      return res.status(404).json({ message: 'Not found' });
    }

    if (req.body.name !== undefined) {
      bidder.name = cleanCompanyName(req.body.name);
      bidder.normalizedName = normalizeSupplierName(bidder.name);
    }

    if (req.body.address !== undefined) {
      bidder.address = cleanAddress([req.body.address]);
    }

    const hasPhoneUpdate =
      req.body.contact !== undefined ||
      req.body.phone !== undefined ||
      req.body.phones !== undefined ||
      req.body.additionalPhones !== undefined;

    const hasEmailUpdate =
      req.body.email !== undefined ||
      req.body.emails !== undefined ||
      req.body.additionalEmails !== undefined;

    const normalized = normalizePayloadArrays({
      phones: req.body.phones !== undefined ? req.body.phones : undefined,
      phone: req.body.phone !== undefined ? req.body.phone : bidder.phone,
      contact: req.body.contact !== undefined ? req.body.contact : bidder.contact,
      additionalPhones:
        req.body.additionalPhones !== undefined ? req.body.additionalPhones : undefined,
      emails: req.body.emails !== undefined ? req.body.emails : undefined,
      email: req.body.email !== undefined ? req.body.email : bidder.email,
      additionalEmails:
        req.body.additionalEmails !== undefined ? req.body.additionalEmails : undefined,
      fax: req.body.fax !== undefined ? req.body.fax : bidder.fax,
      categories: req.body.categories,
      areas: req.body.areas
    });

    if (hasPhoneUpdate) {
      bidder.phones = normalized.phones;
      bidder.phone = normalized.phones[0] || '';
      bidder.contact = normalized.phones[0] || '';
      bidder.additionalPhones = normalized.phones.slice(1);
    }

    if (hasEmailUpdate) {
      bidder.emails = normalized.emails;
      bidder.email = normalized.emails[0] || '';
      bidder.additionalEmails = normalized.emails.slice(1);
    }

    if (req.body.fax !== undefined) {
      bidder.fax = normalized.fax;
    }
    if (normalized.categories !== undefined) {
      bidder.categories = normalized.categories;
    }
    if (normalized.areas !== undefined) {
      bidder.areas = normalized.areas;
    }
    if (req.body.registrationNo !== undefined) {
      bidder.registrationNo = String(req.body.registrationNo || '').trim();
    }
    if (req.body.notes !== undefined) {
      bidder.notes = String(req.body.notes || '').trim();
    }
    if (req.body.isActive !== undefined) {
      bidder.isActive = Boolean(req.body.isActive);
    }
    if (req.body.lastUsedAt !== undefined) {
      bidder.lastUsedAt = req.body.lastUsedAt ? new Date(req.body.lastUsedAt) : null;
    }

    const updated = await bidder.save();
    const item = formatBidder(updated);

    await AuditLog.create({
      user: req.user?.email,
      type: 'update:bidder',
      message: `Updated bidder ${item.name}`
    }).catch((err) => console.error('AuditLog error:', err));

    res.json(item);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({ message: 'Not found' });
    }

    const bidder = await Bidder.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (bidder) {
      await AuditLog.create({
        user: req.user?.email,
        type: 'delete:bidder',
        message: `Deleted bidder ${bidder.name}`
      }).catch((err) => console.error('AuditLog error:', err));
    }

    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
};

exports.mergeDuplicates = async (req, res, next) => {
  try {
    const { primaryId, duplicateIds = [], deleteMerged = false } = req.body || {};
    if (!isValidId(primaryId) || !Array.isArray(duplicateIds) || duplicateIds.length === 0) {
      return res.status(400).json({ message: 'primaryId and non-empty duplicateIds are required.' });
    }

    const validDupIds = duplicateIds.filter((id) => isValidId(id) && id !== primaryId);
    if (validDupIds.length === 0) {
      return res.status(400).json({ message: 'No valid duplicateIds provided.' });
    }

    const primary = await Bidder.findById(primaryId);
    if (!primary) {
      return res.status(404).json({ message: 'Primary bidder not found.' });
    }

    const duplicates = await Bidder.find({ _id: { $in: validDupIds } });
    if (duplicates.length === 0) {
      return res.status(404).json({ message: 'Duplicate bidder records not found.' });
    }

    const phoneSet = new Set([
      primary.phone,
      primary.contact,
      ...(primary.phones || []),
      ...(primary.additionalPhones || [])
    ].filter(Boolean));
    const emailSet = new Set([
      primary.email,
      ...(primary.emails || []),
      ...(primary.additionalEmails || [])
    ].map((e) => String(e || '').toLowerCase().trim()).filter(Boolean));
    const areaSet = new Set(primary.areas || []);
    const catMap = new Map((primary.categories || []).map((c) => [`${c.code}|${c.name}`, c]));
    const indexByCat = [...(primary.indexByCategory || [])];

    for (const dup of duplicates) {
      if (!primary.address && dup.address) primary.address = dup.address;
      if (!primary.fax && dup.fax) primary.fax = dup.fax;
      if (!primary.registrationNo && dup.registrationNo) primary.registrationNo = dup.registrationNo;
      if (dup.notes && !String(primary.notes || '').includes(dup.notes)) {
        primary.notes = [primary.notes, dup.notes].filter(Boolean).join('; ');
      }

      [dup.phone, dup.contact, ...(dup.phones || []), ...(dup.additionalPhones || [])]
        .filter(Boolean)
        .forEach((p) => phoneSet.add(p));
      [dup.email, ...(dup.emails || []), ...(dup.additionalEmails || [])]
        .map((e) => String(e || '').toLowerCase().trim())
        .filter(Boolean)
        .forEach((e) => emailSet.add(e));
      (dup.areas || []).forEach((a) => areaSet.add(a));
      (dup.categories || []).forEach((c) => {
        const k = `${c.code}|${c.name}`;
        if (!catMap.has(k)) catMap.set(k, c);
      });
      (dup.indexByCategory || []).forEach((ic) => {
        if (!indexByCat.some((x) => x.categoryCode === ic.categoryCode && x.categoryName === ic.categoryName && x.area === ic.area)) {
          indexByCat.push(ic);
        }
      });
    }

    const mergedPhones = Array.from(phoneSet);
    const mergedEmails = Array.from(emailSet);
    primary.phones = mergedPhones;
    primary.phone = mergedPhones[0] || '';
    primary.contact = mergedPhones[0] || '';
    primary.additionalPhones = mergedPhones.slice(1);
    primary.emails = mergedEmails;
    primary.email = mergedEmails[0] || '';
    primary.additionalEmails = mergedEmails.slice(1);
    primary.areas = Array.from(areaSet);
    primary.categories = Array.from(catMap.values());
    primary.indexByCategory = indexByCat;
    await primary.save();

    // Re-point references inside Record.bid_bonds and Record.opening_sheet_data.bidders
    const dupIdSet = new Set(validDupIds.map(String));
    const affectedRecords = await Record.find({
      $or: [
        { 'bid_bonds.bidderId': { $in: validDupIds } },
        { 'opening_sheet_data.bidders.bidderId': { $in: validDupIds } }
      ]
    });

    for (const rec of affectedRecords) {
      let modified = false;
      if (Array.isArray(rec.bid_bonds)) {
        rec.bid_bonds.forEach((bb) => {
          if (bb.bidderId && dupIdSet.has(String(bb.bidderId))) {
            bb.bidderId = primary._id.toString();
            modified = true;
          }
        });
      }
      if (rec.opening_sheet_data && Array.isArray(rec.opening_sheet_data.bidders)) {
        rec.opening_sheet_data.bidders.forEach((b) => {
          if (b && b.bidderId && dupIdSet.has(String(b.bidderId))) {
            b.bidderId = primary._id.toString();
            modified = true;
          }
        });
        if (modified) rec.markModified('opening_sheet_data');
      }
      if (modified) await rec.save();
    }

    if (deleteMerged) {
      await Bidder.deleteMany({ _id: { $in: validDupIds } });
    } else {
      await Bidder.updateMany({ _id: { $in: validDupIds } }, { $set: { isActive: false } });
    }

    await AuditLog.create({
      user: req.user?.email,
      type: 'SUPPLIERS_MERGED',
      message: `Merged ${validDupIds.length} duplicate supplier(s) into "${primary.name}"`
    }).catch((err) => console.error('AuditLog error:', err));

    res.json({
      message: `Merged ${validDupIds.length} duplicate record(s) into ${primary.name}.`,
      primary: formatBidder(primary),
      mergedCount: validDupIds.length,
      repointedRecords: affectedRecords.length
    });
  } catch (err) {
    next(err);
  }
};

exports.formatBidder = formatBidder;
