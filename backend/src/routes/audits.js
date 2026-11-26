const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/auditController');

router.get('/', protect, authorize('audits', 'view'), ctrl.list);

router.get('/:id', protect, authorize('audits', 'view'), ctrl.get);

module.exports = router;
