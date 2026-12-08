const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/dashboardController');

router.get('/stats', protect, authorize('records', 'view'), ctrl.getStats);

module.exports = router;
