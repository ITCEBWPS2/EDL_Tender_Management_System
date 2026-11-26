const Notification = require('../models/Notification');
const { normalizeRole } = require('../config/roles');

/**
 * GET /api/notifications
 * Get own notifications (paginated + unreadCount + filters)
 */
exports.getMyNotifications = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const userRole = normalizeRole(req.user?.role);

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {
      $or: [
        { user: userId },
        { role: userRole }
      ]
    };

    // Filter by unread
    if (req.query.unread === 'true') {
      query.isRead = false;
    } else if (req.query.unread === 'false') {
      query.isRead = true;
    }

    // Filter by since (ISO timestamp or Date)
    if (req.query.since) {
      const sinceDate = new Date(req.query.since);
      if (!isNaN(sinceDate.getTime())) {
        query.createdAt = { $gt: sinceDate };
      }
    }

    // Filter by notification type
    if (req.query.type && req.query.type !== 'all') {
      query.type = req.query.type;
    }

    const baseUserQuery = {
      $or: [
        { user: userId },
        { role: userRole }
      ]
    };

    const [items, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ ...baseUserQuery, isRead: false })
    ]);

    const mapped = items.map(n => ({
      id: n._id.toString(),
      _id: n._id.toString(),
      title: n.title,
      message: n.message,
      type: n.type || 'workflow',
      tenderId: n.tenderId ? n.tenderId.toString() : null,
      tenderNumber: n.tenderNumber || '',
      link: n.link || '',
      isRead: !!n.isRead,
      readAt: n.readAt || null,
      createdAt: n.createdAt
    }));

    res.json({
      items: mapped,
      total,
      page,
      limit,
      unreadCount
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Mark single notification as read
 */
exports.markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id || req.user?.id;
    const userRole = normalizeRole(req.user?.role);

    const updated = await Notification.findOneAndUpdate(
      {
        _id: id,
        $or: [
          { user: userId },
          { role: userRole }
        ]
      },
      {
        isRead: true,
        readAt: new Date()
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ success: true, notification: updated });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/read-all
 * Mark all own notifications as read
 */
exports.markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const userRole = normalizeRole(req.user?.role);

    const query = {
      $or: [
        { user: userId },
        { role: userRole }
      ],
      isRead: false
    };

    const result = await Notification.updateMany(query, {
      isRead: true,
      readAt: new Date()
    });

    res.json({
      success: true,
      modifiedCount: result.modifiedCount || 0
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/notifications/:id
 * Delete single notification
 */
exports.deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?._id || req.user?.id;
    const userRole = normalizeRole(req.user?.role);

    const deleted = await Notification.findOneAndDelete({
      _id: id,
      $or: [
        { user: userId },
        { role: userRole }
      ]
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ success: true, message: 'Notification deleted' });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/notifications/read
 * Delete all read notifications for user
 */
exports.deleteReadNotifications = async (req, res, next) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const userRole = normalizeRole(req.user?.role);

    const result = await Notification.deleteMany({
      $or: [
        { user: userId },
        { role: userRole }
      ],
      isRead: true
    });

    res.json({
      success: true,
      deletedCount: result.deletedCount || 0
    });
  } catch (err) {
    next(err);
  }
};
