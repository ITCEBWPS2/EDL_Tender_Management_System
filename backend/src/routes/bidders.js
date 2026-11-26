const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/bidderController');
const { validateCreateBidder, validateUpdateBidder } = require('../validators/bidderValidator');

router.get('/', protect, authorize('suppliers', 'view'), ctrl.list);
router.post('/', protect, authorize('suppliers', 'add'), validateCreateBidder, ctrl.create);
router.get('/:id', protect, authorize('suppliers', 'view'), ctrl.get);
router.put('/:id', protect, authorize('suppliers', 'edit'), validateUpdateBidder, ctrl.update);
router.delete('/:id', protect, authorize('suppliers', 'delete'), ctrl.remove);

module.exports = router;
