const express = require('express');
const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/categories', require('./categories'));
router.use('/bidders', require('./bidders'));
router.use('/staff', require('./staff'));
router.use('/records', require('./records'));
router.use('/departments', require('./departments'));
router.use('/committees', require('./committees'));
router.use('/users', require('./users'));
router.use('/audits', require('./audits'));
router.use('/notifications', require('./notifications'));
router.use('/suppliers', require('./suppliers'));
router.use('/tenders', require('./tenders'));
router.use('/pl-codes', require('./plCodes'));
router.use('/dashboard', require('./dashboard'));

const { protect, authorize } = require('../middleware/auth');
const openingImportCtrl = require('../controllers/openingSheetImportController');
router.get('/opening-sheet/template', protect, authorize(['clerk1', 'admin', 'super_admin']), openingImportCtrl.downloadImportTemplate);
router.use('/access-rights', require('./accessRights'));
router.use('/reports', require('./reports'));
router.use('/report-sheets', require('./reportSheets'));
router.use('/admin/email', require('./adminEmail'));

module.exports = router;
