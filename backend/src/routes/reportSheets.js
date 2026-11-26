const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const excelUpload = require('../middleware/excelUpload');
const reportSheetController = require('../controllers/reportSheetController');

// All endpoints require authentication and report view/edit permissions
router.use(protect);
router.use(authorize('reports', 'view'));

// Download blank template for report type
router.get('/:type/template', reportSheetController.downloadTemplate);

// Parse Excel and return preview validation
router.post(
  '/:type/parse-preview',
  authorize('reports', 'edit'),
  excelUpload.single('file'),
  reportSheetController.parsePreview
);

// Commit import (replace or append)
router.post('/:type/import', authorize('reports', 'edit'), reportSheetController.commitImport);

// Export current rows as xlsx or pdf
router.post('/:type/export', reportSheetController.exportReport);

// Get rows by report type
router.get('/:type', reportSheetController.getRows);

// Add single row
router.post('/:type/rows', authorize('reports', 'edit'), reportSheetController.addRow);

// Update single row
router.put('/:type/rows/:id', authorize('reports', 'edit'), reportSheetController.updateRow);

// Delete single row
router.delete('/:type/rows/:id', authorize('reports', 'edit'), reportSheetController.deleteRow);

// Clear all rows of report type
router.delete('/:type', authorize('reports', 'edit'), reportSheetController.clearAll);

module.exports = router;
