const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/departmentController');
const { validateCreateDepartment, validateUpdateDepartment } = require('../validators/departmentValidator');

router.get('/', protect, authorize('departments', 'view'), ctrl.list);
router.post('/', protect, authorize('departments', 'add'), validateCreateDepartment, ctrl.create);
router.get('/:id', protect, authorize('departments', 'view'), ctrl.get);
router.put('/:id', protect, authorize('departments', 'edit'), validateUpdateDepartment, ctrl.update);
router.delete('/:id', protect, authorize('departments', 'delete'), ctrl.remove);

module.exports = router;
