const express = require('express');
const multer = require('multer');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/committeeController');
const importCtrl = require('../controllers/committeeImportController');
const { validateCreateCommittee, validateUpdateCommittee } = require('../validators/committeeValidator');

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

router.get('/import/template', protect, authorize('committees', 'add'), importCtrl.downloadTemplate);
router.post('/import/preview', protect, authorize('committees', 'add'), upload.single('file'), importCtrl.previewImport);
router.post('/import/confirm', protect, authorize('committees', 'add'), importCtrl.confirmImport);
router.post('/import/undo', protect, requireSuperAdmin, importCtrl.undoImport);

router.get('/', protect, authorize('committees', 'view'), ctrl.list);
router.get('/admin', protect, authorize('committees', 'view'), ctrl.adminList);
router.post('/', protect, authorize('committees', 'add'), validateCreateCommittee, ctrl.create);
router.get('/:id', protect, authorize('committees', 'view'), ctrl.get);
router.put('/:id', protect, authorize('committees', 'edit'), validateUpdateCommittee, ctrl.update);
router.patch('/:id/deactivate', protect, authorize('committees', 'edit'), ctrl.deactivate);
router.delete('/:id', protect, authorize('committees', 'delete'), ctrl.remove);

module.exports = router;
