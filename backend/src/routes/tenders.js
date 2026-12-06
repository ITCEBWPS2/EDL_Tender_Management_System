const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const ctrl = require('../controllers/tenderManagementController');

// ── Search & Read ──────────────────────────────────────────
// All authenticated users with 'records' view permission can search
router.get('/search', protect, authorize('records', 'view'), ctrl.searchTenders);

// Preview the next auto-generated sequence number
// Only roles that can ADD records need this (clerk1, clerk2, admin, super_admin)
router.get('/next-number', protect, authorize('records', 'add'), ctrl.getNextNumber);
router.get('/check-number', protect, authorize('records', 'add'), ctrl.checkNumber);
router.get('/check-pl-code', protect, authorize('records', 'add'), ctrl.checkPlCode);

// Get single tender by id – any role with records:view
router.get('/:id', protect, authorize('records', 'view'), ctrl.getTenderById);

// ── Clerk 2 write routes (manage, poles, materials, service) ──
// Clerk 2, admin, super_admin can edit these sections.
// We use authorize('records','edit') since these are edits on existing records.
router.put('/:id/manage', protect, authorize('records', 'edit'), ctrl.updateManage);

// Section 3 Tabs: Poles CRUD
router.get('/:id/poles', protect, authorize('records', 'view'), ctrl.listPoles);
router.post('/:id/poles', protect, authorize('records', 'edit'), ctrl.createPole);
router.put('/:id/poles/:poleId', protect, authorize('records', 'edit'), ctrl.updatePole);
router.delete('/:id/poles/:poleId', protect, authorize('records', 'delete'), ctrl.deletePole);

// Section 3 Tabs: Materials CRUD
router.get('/:id/materials', protect, authorize('records', 'view'), ctrl.listMaterials);
router.post('/:id/materials', protect, authorize('records', 'edit'), ctrl.createMaterial);
router.put('/:id/materials/:materialId', protect, authorize('records', 'edit'), ctrl.updateMaterial);
router.delete('/:id/materials/:materialId', protect, authorize('records', 'delete'), ctrl.deleteMaterial);

// Section 3 Tabs: Service CRUD
router.get('/:id/service', protect, authorize('records', 'view'), ctrl.listServices);
router.post('/:id/service', protect, authorize('records', 'edit'), ctrl.createService);
router.put('/:id/service/:serviceId', protect, authorize('records', 'edit'), ctrl.updateService);
router.delete('/:id/service/:serviceId', protect, authorize('records', 'delete'), ctrl.deleteService);

// ── Clerk 3 write route ─────────────────────────────────────
// Clerk 3 can edit their own fields (performance bond, status, remarks)
// clerk3 has records:edit permission, so this works with authorize('records','edit').
// super_admin and admin also pass since they also have records:edit.
router.put('/:id/clerk3', protect, authorize('records', 'edit'), ctrl.updateClerk3);
router.post('/:id/bid-bond/verify', protect, authorize('records', 'edit'), ctrl.verifyBidBond);

// ── Sequential Workflow Routes ───────────────────────────────
const workflowCtrl = require('../controllers/workflowController');
router.post('/:id/workflow/submit', protect, authorize('workflow', 'edit'), workflowCtrl.submitStage);
router.post('/:id/workflow/return', protect, authorize('workflow', 'edit'), workflowCtrl.returnStage);

// ── BEC Appointment Letter Routes ─────────────────────────────
// Permissions: clerk1 (add/edit/view), admin, super_admin (all), ce_com (view/download). Others: no access.
const becCtrl = require('../controllers/becLetterController');

router.get(
  '/:id/bec-letter',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com']),
  becCtrl.getBecLetter
);

router.put(
  '/:id/bec-letter',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  becCtrl.saveBecLetter
);

router.get(
  '/:id/bec-letter/download',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com']),
  becCtrl.downloadBecLetter
);

router.post(
  '/:id/bec-letter/download',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com']),
  becCtrl.downloadBecLetter
);

// ── Bid Time Schedule Download Routes ──────────────────────────
const timeScheduleCtrl = require('../controllers/timeScheduleController');

router.get(
  '/:id/time-schedule/download',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com']),
  timeScheduleCtrl.downloadTimeSchedule
);

router.post(
  '/:id/time-schedule/download',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com']),
  timeScheduleCtrl.downloadTimeSchedule
);

// ── Tender Opening Sheet Routes ───────────────────────────────
// Permissions: clerk1 only (add/edit/view/download). Others: 403 Forbidden.
const openingCtrl = require('../controllers/openingSheetController');

router.get(
  '/:id/opening-sheet',
  protect,
  authorize(['clerk1']),
  openingCtrl.getOpeningSheet
);

router.put(
  '/:id/opening-sheet',
  protect,
  authorize(['clerk1']),
  openingCtrl.saveOpeningSheet
);

router.get(
  '/:id/opening-sheet/download',
  protect,
  authorize(['clerk1']),
  openingCtrl.downloadOpeningSheet
);

router.post(
  '/:id/opening-sheet/download',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  openingCtrl.downloadOpeningSheet
);

router.post(
  '/:id/opening-sheet/export-and-save',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  openingCtrl.exportAndSaveOpeningSheet
);

const openingImportCtrl = require('../controllers/openingSheetImportController');
const excelUpload = require('../middleware/excelUpload');

function handleExcelUpload(req, res, next) {
  excelUpload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'File size exceeds the 10 MB limit.' });
      }
      if (err.code === 'INVALID_FILE_TYPE' || err.status === 415) {
        return res.status(415).json({ message: err.message || 'Invalid file type. Allowed: .xlsx, .xls, .csv' });
      }
      return res.status(err.status || 400).json({ message: err.message || 'File upload failed.' });
    }
    next();
  });
}

router.post(
  '/:id/opening-sheet/import-preview',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  handleExcelUpload,
  openingImportCtrl.previewImport
);

router.post(
  '/:id/opening-sheet/import',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  openingImportCtrl.confirmImport
);

// ── Bond Extension Letter Routes (Clerk 3 only: Bid Bond & Performance Bond) ───────────────
// Permissions: clerk3, admin, super_admin. Others: 403 Forbidden.
const bondExtendCtrl = require('../controllers/bondExtendController');

// Bid Bond Extend Routes
router.get(
  '/bid-bond-extend/list',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.listBondTenders('bid')
);

router.get(
  '/:id/bid-bond-extend-letter',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.getBondExtendLetter('bid')
);

router.put(
  '/:id/bid-bond-extend-letter',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.saveBondExtendLetter('bid')
);

router.get(
  '/:id/bid-bond-extend-letter/download',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.downloadBondExtendLetter('bid')
);

// Performance Bond Extend Routes
router.get(
  '/performance-bond-extend/list',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.listBondTenders('performance')
);

router.get(
  '/:id/performance-bond-extend-letter',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.getBondExtendLetter('performance')
);

router.put(
  '/:id/performance-bond-extend-letter',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.saveBondExtendLetter('performance')
);

router.get(
  '/:id/performance-bond-extend-letter/download',
  protect,
  authorize(['clerk3', 'admin', 'super_admin']),
  bondExtendCtrl.downloadBondExtendLetter('performance')
);

// ── BEC Committee Appointment Emails ─────────────────────────
const becEmailCtrl = require('../controllers/becEmailController');

router.get(
  '/:id/bec-emails',
  protect,
  authorize(['clerk1', 'admin', 'super_admin', 'ce_com', 'clerk2', 'clerk3', 'procurement', 'user']),
  becEmailCtrl.getTenderBecEmailLogs
);

router.post(
  '/:id/bec-emails/resend',
  protect,
  authorize(['clerk1', 'admin', 'super_admin']),
  becEmailCtrl.resendBecEmails
);

module.exports = router;


