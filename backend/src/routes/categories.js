const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/categoryController');
const { validateCreateCategory, validateUpdateCategory } = require('../validators/categoryValidator');

router.get('/', protect, authorize('categories', 'view'), ctrl.list);
router.post('/', protect, authorize('categories', 'add'), validateCreateCategory, ctrl.create);
router.get('/:id', protect, authorize('categories', 'view'), ctrl.get);
router.put('/:id', protect, authorize('categories', 'edit'), validateUpdateCategory, ctrl.update);
router.delete('/:id', protect, authorize('categories', 'delete'), ctrl.remove);

module.exports = router;
