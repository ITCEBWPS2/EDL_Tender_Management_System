const express = require('express');
const multer = require('multer');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/bidderController');
const importCtrl = require('../controllers/supplierImportController');
const { validateCreateBidder, validateUpdateBidder } = require('../validators/bidderValidator');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

const requireSuperAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'Forbidden: Super Admin access required.' });
  }
  return next();
};

router.get('/import/template', protect, requireSuperAdmin, importCtrl.downloadTemplate);
router.post('/import/preview', protect, requireSuperAdmin, upload.single('file'), importCtrl.previewImport);
router.post('/import/confirm', protect, requireSuperAdmin, importCtrl.confirmImport);
router.post('/import/undo', protect, requireSuperAdmin, importCtrl.undoImport);

router.get('/', protect, authorize('suppliers', 'view'), ctrl.list);
router.post('/', protect, authorize('suppliers', 'add'), validateCreateBidder, ctrl.create);
router.get('/:id', protect, authorize('suppliers', 'view'), ctrl.get);
router.put('/:id', protect, authorize('suppliers', 'edit'), validateUpdateBidder, ctrl.update);
router.delete('/:id', protect, authorize('suppliers', 'delete'), ctrl.remove);

module.exports = router;
