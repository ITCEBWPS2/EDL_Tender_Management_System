const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const polesReportController = require('../controllers/polesReportController');
const servicesReportController = require('../controllers/servicesReportController');
const materialsReportController = require('../controllers/materialsReportController');
const Record = require('../models/Record');
const PoleRecord = require('../models/PoleRecord');
const MaterialRecord = require('../models/MaterialRecord');
const ServiceRecord = require('../models/ServiceRecord');
const { getCategoryFilterForScope } = require('../config/reportScope');

// GET /api/reports/tenders?scope=poles|materials|services
// Returns tenders that are in scope and have records for the given report type
router.get('/tenders', protect, authorize('reports', 'view'), async (req, res, next) => {
  try {
    const scope = (req.query.scope || '').toLowerCase();
    let distinctRecordIds = [];

    if (scope === 'poles') {
      distinctRecordIds = await PoleRecord.distinct('record_id');
    } else if (scope === 'materials') {
      distinctRecordIds = await MaterialRecord.distinct('record_id');
    } else if (scope === 'services') {
      distinctRecordIds = await ServiceRecord.distinct('record_id');
    }

    let filter = {};
    if (scope && ['poles', 'materials', 'services'].includes(scope)) {
      const catFilter = getCategoryFilterForScope(scope);
      filter = {
        $or: [
          { _id: { $in: distinctRecordIds } },
          catFilter
        ]
      };
      // If we only want tenders that actually have child records:
      if (distinctRecordIds.length > 0) {
        filter = {
          $and: [
            filter,
            { _id: { $in: distinctRecordIds } }
          ]
        };
      } else {
        filter = { _id: { $in: [] } };
      }
    }

    const tenders = await Record.find(filter, { _id: 1, tender_number: 1, category: 1, description: 1, pl_code: 1 })
      .sort({ tender_number: 1 })
      .lean();

    const formatted = tenders.map(t => ({
      id: t._id.toString(),
      tenderNumber: t.tender_number,
      description: t.description || '',
      category: t.category || '',
      plCode: t.pl_code || ''
    })).filter(t => t.tenderNumber);

    res.json({
      success: true,
      data: formatted
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/poles?tenderId=&from=&to=&supplierId=&status=&format=json|pdf|xlsx
router.get('/poles', protect, authorize('reports', 'view'), polesReportController.getPolesReport);

// GET /api/reports/services?tenderId=&serviceType=&supplierId=&from=&to=&format=json|pdf|xlsx
router.get('/services', protect, authorize('reports', 'view'), servicesReportController.getServicesReport);

// GET /api/reports/materials?tenderId=&supplierId=&itemCode=&from=&to=&format=json|pdf|xlsx
router.get('/materials', protect, authorize('reports', 'view'), materialsReportController.getMaterialsReport);

module.exports = router;
