const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { getNotificationLogs, runTestCheck, runDelayTestCheck } = require('../controllers/notificationController');
const userNotifCtrl = require('../controllers/userNotificationController');

// User in-app notifications (all authenticated users)
router.get('/', protect, (req, res, next) => {
  // If ?logs=true or caller is specifically asking for admin email logs, route to getNotificationLogs
  if (req.query.logs === 'true') {
    return authorize('Admin', 'Super Admin')(req, res, () => getNotificationLogs(req, res, next));
  }
  return userNotifCtrl.getMyNotifications(req, res, next);
});

router.get('/logs', protect, authorize('Admin', 'Super Admin'), getNotificationLogs);
router.patch('/read-all', protect, userNotifCtrl.markAllAsRead);
router.patch('/:id/read', protect, userNotifCtrl.markAsRead);
router.delete('/read', protect, userNotifCtrl.deleteReadNotifications);
router.delete('/:id', protect, userNotifCtrl.deleteNotification);

// Email test runs (Admin / Super Admin)
router.post('/test-run', protect, authorize('Admin', 'Super Admin'), runTestCheck);
router.post('/test-run-delays', protect, authorize('Admin', 'Super Admin'), runDelayTestCheck);

module.exports = router;
