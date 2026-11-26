const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');

const formatAuditLog = (row) => {
  if (!row) return null;

  const id = row._id ? row._id.toString() : '';
  const ip = row.ipAddress || row.ip_address || '';
  const userAgent = row.userAgent || row.user_agent || '';

  return {
    _id: id,
    id,
    user: row.user || 'System',
    type: row.type || '',
    message: row.message || '',
    ipAddress: ip,
    ip_address: ip,
    userAgent: userAgent,
    timestamp: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
};

exports.list = async (req, res, next) => {
  try {
    const { ipAddress, type, user, search, page, limit } = req.query;

    const query = {};

    // IP address filter (partial match)
    if (ipAddress && String(ipAddress).trim() !== '') {
      const escapedIp = String(ipAddress).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const ipRegex = new RegExp(escapedIp, 'i');
      query.$or = [
        { ipAddress: { $regex: ipRegex } },
        { ip_address: { $regex: ipRegex } }
      ];
    }

    // Action type filter
    if (type && type !== 'All' && String(type).trim() !== '') {
      const escapedType = String(type).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.type = { $regex: new RegExp(escapedType, 'i') };
    }

    // User filter
    if (user && String(user).trim() !== '') {
      const escapedUser = String(user).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.user = { $regex: new RegExp(escapedUser, 'i') };
    }

    // Generic search across user, message, and ipAddress
    if (search && String(search).trim() !== '') {
      const escapedSearch = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const sRegex = new RegExp(escapedSearch, 'i');
      const searchConditions = [
        { user: { $regex: sRegex } },
        { message: { $regex: sRegex } },
        { ipAddress: { $regex: sRegex } },
        { ip_address: { $regex: sRegex } }
      ];

      if (query.$or) {
        query.$and = [
          { $or: query.$or },
          { $or: searchConditions }
        ];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    // Pagination support if page & limit provided
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);

    let dbQuery = AuditLog.find(query).sort({ created_at: -1 });

    if (!isNaN(pageNum) && !isNaN(limitNum) && pageNum > 0 && limitNum > 0) {
      const total = await AuditLog.countDocuments(query);
      const data = await dbQuery
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean();

      return res.json({
        items: data.map(formatAuditLog),
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum)
      });
    }

    // Default: return list (up to 500 records) to preserve compatibility
    const data = await dbQuery.limit(500).lean();
    const items = data.map(formatAuditLog);

    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.get = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Not found' });
    }

    const data = await AuditLog.findById(id).lean();

    if (!data) {
      return res.status(404).json({ message: 'Not found' });
    }

    res.json(formatAuditLog(data));
  } catch (err) {
    next(err);
  }
};
