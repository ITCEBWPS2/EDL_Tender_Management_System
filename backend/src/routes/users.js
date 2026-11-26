const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/userController');
const { validateCreateUser, validateUpdateUser } = require('../validators/userValidator');

router.get('/', protect, authorize('users', 'view'), ctrl.list);
router.post('/', protect, authorize('users', 'add'), validateCreateUser, ctrl.create);
router.get('/:id', protect, authorize('users', 'view'), ctrl.get);
router.put('/:id', protect, authorize('users', 'edit'), validateUpdateUser, ctrl.update);
router.post('/:id/reset-password', protect, authorize('users', 'edit'), ctrl.resetPassword);
router.delete('/:id', protect, authorize('users', 'delete'), ctrl.remove);

module.exports = router;
