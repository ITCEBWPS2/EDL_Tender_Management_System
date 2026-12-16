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
  limits: { fileSize: 20 * 1024 * 1024 }
});

const requireAdminOrSuperAdmin = (req, res, next) => {
  const role = String(req.user?.role || '').toLowerCase();
  if (!req.user || (role !== 'admin' && role !== 'super_admin')) {
    return res.status(403).json({ message: 'Forbidden: Admin or Super Admin access required.' });
  }
  return next();
};

const handleUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'Uploaded file exceeds the 20 MB limit.' });
      }
      return res.status(400).json({ message: err.message || 'File upload failed.' });
    }
    return next();
  });
};

router.get('/import/template', protect, requireAdminOrSuperAdmin, importCtrl.downloadTemplate);
router.post('/import/preview', protect, requireAdminOrSuperAdmin, handleUpload, importCtrl.previewImport);
router.post('/import/confirm', protect, requireAdminOrSuperAdmin, importCtrl.confirmImport);
router.post('/import/undo', protect, requireAdminOrSuperAdmin, importCtrl.undoImport);

router.get('/repair/preview', protect, requireAdminOrSuperAdmin, importCtrl.previewRepair);
router.post('/repair/apply', protect, requireAdminOrSuperAdmin, importCtrl.applyRepair);
router.post('/merge', protect, requireAdminOrSuperAdmin, ctrl.mergeDuplicates);

router.get('/', protect, authorize('suppliers', 'view'), ctrl.list);
router.post('/', protect, authorize('suppliers', 'add'), validateCreateBidder, ctrl.create);
router.get('/:id', protect, authorize('suppliers', 'view'), ctrl.get);
router.put('/:id', protect, authorize('suppliers', 'edit'), validateUpdateBidder, ctrl.update);
router.delete('/:id', protect, authorize('suppliers', 'delete'), ctrl.remove);

module.exports = router;
