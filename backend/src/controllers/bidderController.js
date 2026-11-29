const mongoose = require('mongoose');
const Bidder = require('../models/Bidder');
const AuditLog = require('../utils/auditLogger');

const formatBidder = (bidder) => {
  if (!bidder) return null;

  const id = bidder._id.toString();

  return {
    _id: id,
    id,
    name: bidder.name || '',
    email: bidder.email || '',
    address: bidder.address || '',
    contact: bidder.contact || '',
    phone: bidder.phone || bidder.contact || '',
    isActive: bidder.isActive !== false,
    isImported: !!bidder.isImported,
    lastUsedAt: bidder.lastUsedAt || null,
    createdAt: bidder.created_at,
    updatedAt: bidder.updated_at
  };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.list = async (req, res, next) => {
  try {
    const query = { isActive: { $ne: false } };
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { name: regex },
        { address: regex },
        { email: regex },
        { phone: regex },
        { contact: regex }
      ];
    }

    let cursor = Bidder.find(query).sort({ lastUsedAt: -1, name: 1, created_at: -1 });
    if (req.query.limit !== undefined) {
      const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 200);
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
    const { name, email, address, contact, phone } = req.body;
    const searchKey = typeof Bidder.buildSearchKey === 'function'
      ? Bidder.buildSearchKey(name, address)
      : '';

    if (searchKey) {
      const existing = await Bidder.findOne({ searchKey, isActive: { $ne: false } });
      if (existing) {
        return res.status(200).json({ ...formatBidder(existing), duplicate: true });
      }
    }

    const bidder = await Bidder.create({
      name: (name || '').trim(),
      email: (email || '').trim(),
      address: (address || '').trim(),
      contact: (contact || '').trim(),
      phone: (phone || contact || '').trim(),
      createdBy: req.user?._id || req.user?.id || null
    });

    const item = formatBidder(bidder);

    await AuditLog.create({
      user: req.user?.email,
      type: 'create:bidder',
      message: `Created bidder ${item.name}`
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const bidder = await Bidder.findById(req.params.id);

    if (!bidder) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    res.json(formatBidder(bidder));
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    const bidder = await Bidder.findById(req.params.id);

    if (!bidder) {
      return res.status(404).json({
        message: 'Not found'
      });
    }

    if (req.body.name !== undefined) {
      bidder.name = req.body.name;
    }

    if (req.body.email !== undefined) {
      bidder.email = req.body.email;
    }

    if (req.body.address !== undefined) {
      bidder.address = req.body.address;
    }

    if (req.body.contact !== undefined) {
      bidder.contact = req.body.contact;
    }

    if (req.body.phone !== undefined) {
      bidder.phone = req.body.phone;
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
    }).catch(err =>
      console.error('AuditLog error:', err)
    );

    res.json(item);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(404).json({
        message: 'Not found'
      });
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
      }).catch(err =>
        console.error('AuditLog error:', err)
      );
    }

    res.json({
      message: 'Deleted'
    });
  } catch (err) {
    next(err);
  }
};
