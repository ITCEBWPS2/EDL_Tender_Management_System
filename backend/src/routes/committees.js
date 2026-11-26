const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/committeeController');
const { validateCreateCommittee, validateUpdateCommittee } = require('../validators/committeeValidator');

router.get('/', protect, authorize('committees', 'view'), ctrl.list);
router.get('/admin', protect, authorize('committees', 'view'), ctrl.adminList);
router.post('/', protect, authorize('committees', 'add'), validateCreateCommittee, ctrl.create);
router.get('/:id', protect, authorize('committees', 'view'), ctrl.get);
router.put('/:id', protect, authorize('committees', 'edit'), validateUpdateCommittee, ctrl.update);
router.patch('/:id/deactivate', protect, authorize('committees', 'edit'), ctrl.deactivate);
router.delete('/:id', protect, authorize('committees', 'delete'), ctrl.remove);

module.exports = router;
