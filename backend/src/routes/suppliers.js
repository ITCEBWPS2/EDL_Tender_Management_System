const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/supplierController');

// Suppliers: full CRUD protected by action permissions
router.get('/', protect, authorize('suppliers', 'view'), ctrl.list);
router.post('/', protect, authorize('suppliers', 'add'), ctrl.create);
router.get('/:id', protect, authorize('suppliers', 'view'), ctrl.get);
router.put('/:id', protect, authorize('suppliers', 'edit'), ctrl.update);
router.delete('/:id', protect, authorize('suppliers', 'delete'), ctrl.remove);

module.exports = router;
