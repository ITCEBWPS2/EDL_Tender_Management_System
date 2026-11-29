const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/auth');
const { PERMISSIONS } = require('../config/permissions');
const ctrl = require('../controllers/recordController');
const { validateCreateRecord, validateUpdateRecord } = require('../validators/recordValidator');
const { handleDocumentUpload } = require('../middleware/upload');
const excelUpload = require('../middleware/excelUpload');

// All roles in records:view can view tender records
router.get('/', protect, authorize('records', 'view'), ctrl.list);
// Excel Preview - does not write to database

router.post(

  '/preview-excel',

  protect,

  authorize('records', 'add'),

  excelUpload.single('file'),

  ctrl.previewExcel

);

// Excel Import
router.post(
  '/import-excel',
  protect,
  authorize('records', 'add'),
  excelUpload.single('file'),
  ctrl.importExcel
);

// Create record
router.post('/', protect, authorize('records', 'add'), validateCreateRecord, ctrl.create);

// Get record
router.get('/:id', protect, authorize('records', 'view'), ctrl.get);

// Update record
router.put('/:id', protect, authorize('records', 'edit'), validateUpdateRecord, ctrl.update);

// Delete record (Clerk 1 is not allowed to delete tender records or drafts)
router.delete('/:id', protect, authorize('records', 'delete'), ctrl.remove);

// Documents
router.post('/:id/documents', protect, authorize('documents', 'add'), handleDocumentUpload, ctrl.uploadDocuments);

router.get('/:id/documents', protect, authorize('documents', 'view'), ctrl.listDocuments);

router.get('/:id/documents/:docId/download', protect, authorize('documents', 'view'), ctrl.downloadDocument);

router.delete('/:id/documents/:docId', protect, authorize('documents', 'delete'), ctrl.deleteDocument);

module.exports = router;
