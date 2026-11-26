const User = require('../models/user');
const Notification = require('../models/Notification');
const { normalizeRole } = require('../config/roles');

/**
 * Creates notifications for users based on role or specific user ID
 * @param {Object} options
 * @param {string} [options.role] - Target role (e.g. 'clerk2', 'clerk3', 'admin')
 * @param {string|Array<string>} [options.userId] - Specific user ID(s)
 * @param {string} options.title - Notification title
 * @param {string} options.message - Notification message
 * @param {string} options.tenderId - Related tender ID
 * @param {string} options.tenderNumber - Formatted tender number
 * @param {string} [options.type='workflow'] - Notification type
 */
async function sendNotification({ role, userId, title, message, tenderId, tenderNumber, type = 'workflow', link = '' }) {
  try {
    const notificationsToInsert = [];

    if (userId) {
      const userIds = Array.isArray(userId) ? userId : [userId];
      for (const uId of userIds) {
        notificationsToInsert.push({
          user: uId,
          role: role || '',
          type,
          title,
          message,
          tenderId: tenderId || null,
          tenderNumber: tenderNumber || '',
          link: link || '',
          isRead: false
        });
      }
    } else if (role) {
      const canonical = normalizeRole(role);
      // Find all active users with this role (handling canonical and legacy aliases)
      const roleFilter = [
        canonical,
        role,
        role.toLowerCase(),
        role === 'clerk1' ? 'Clerk 1' : null,
        role === 'clerk2' ? 'Clerk 2' : null,
        role === 'clerk3' ? 'Clerk 3' : null,
        role === 'admin' ? 'Admin' : null,
        role === 'super_admin' ? 'Super Admin' : null
      ].filter(Boolean);

      const activeUsers = await User.find({
        role: { $in: roleFilter },
        status: { $regex: /^active$/i }
      }).select('_id email role');

      if (activeUsers.length > 0) {
        for (const u of activeUsers) {
          notificationsToInsert.push({
            user: u._id,
            role: canonical,
            type,
            title,
            message,
            tenderId: tenderId || null,
            tenderNumber: tenderNumber || '',
            link: link || '',
            isRead: false
          });
        }
      } else {
        // Fallback: create role-targeted notification entry
        notificationsToInsert.push({
          user: null,
          role: canonical,
          type,
          title,
          message,
          tenderId: tenderId || null,
          tenderNumber: tenderNumber || '',
          link: link || '',
          isRead: false
        });
      }
    }

    if (notificationsToInsert.length > 0) {
      await Notification.insertMany(notificationsToInsert);
    }
  } catch (err) {
    console.error('sendNotification error:', err);
  }
}

module.exports = {
  sendNotification
};
