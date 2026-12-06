const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/plCodeController');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB
  },
});

const importLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many import requests, please try again later.' },
});

router.get('/', protect, authorize('records', 'view'), ctrl.list);
router.get('/imports', protect, authorize('admin', 'super_admin'), ctrl.imports);
router.get('/import/template', protect, authorize('admin', 'super_admin'), ctrl.downloadTemplate);
router.post(
  '/import/preview',
  protect,
  authorize('admin', 'super_admin'),
  importLimiter,
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        console.error('[plCodes.upload]', err);
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ message: 'File too large (max 20 MB)' });
        }
        return res.status(400).json({ message: err.message || 'File upload failed' });
      }
      next();
    });
  },
  ctrl.importPreview
);
router.post(
  '/import/confirm',
  protect,
  authorize('admin', 'super_admin'),
  importLimiter,
  ctrl.importConfirm
);

router.get('/:plCode', protect, authorize('records', 'view'), ctrl.getOne);
router.post('/', protect, authorize('admin', 'super_admin'), ctrl.upsert);
router.put('/:plCode', protect, authorize('admin', 'super_admin'), ctrl.upsert);
router.delete('/:plCode', protect, authorize('admin', 'super_admin'), ctrl.deactivate);

module.exports = router;
