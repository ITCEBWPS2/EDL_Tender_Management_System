const mongoose = require('mongoose');
const Record = require('../models/Record');
const {
  createDefaultTimeSchedule,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');
const { generateTimeScheduleDocx } = require('../utils/timeScheduleDocxGenerator');
const { generateTimeSchedulePdf } = require('../utils/timeSchedulePdfGenerator');

function mapSavedRecordSchedule(record) {
  if (!record) return createDefaultTimeSchedule();
  if (Array.isArray(record.time_schedule) && record.time_schedule.length > 0) {
    return record.time_schedule.map((item, idx) => ({
      no: Number(item.no) || idx + 1,
      activity: item.activity || '',
      durationWeeks: item.duration_weeks !== undefined && item.duration_weeks !== null ? Number(item.duration_weeks) : 0,
      expectedDate: normalizeIsoDate(item.expected_date),
      isManual: Boolean(item.is_manual),
      isOverridden: Boolean(item.is_overridden),
      notRequired: Boolean(item.not_required),
      actualDate: normalizeIsoDate(item.actual_date)
    }));
  }
  return createDefaultTimeSchedule();
}

/**
 * GET / POST /api/tenders/:id/time-schedule/download?format=docx|pdf
 * Supports unsaved screen state via POST body, or saved record via GET.
 */
exports.downloadTimeSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = String(req.query.format || req.body?.format || 'docx').toLowerCase();

    let record = null;
    if (id && id !== 'preview' && id !== 'unsaved') {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid tender ID' });
      }
      record = await Record.findById(id).lean();
      if (!record) {
        return res.status(404).json({ message: 'Tender record not found' });
      }
    }

    const body = req.method === 'POST' && req.body && typeof req.body === 'object' ? req.body : {};

    const tenderNumber = (typeof body.tenderNumber === 'string' && body.tenderNumber.trim())
      ? body.tenderNumber.trim()
      : (record?.tender_number || 'DRAFT');

    const description = (typeof body.description === 'string' && body.description.trim())
      ? body.description.trim()
      : (record?.description || '');

    const rawSchedule = Array.isArray(body.timeSchedule) && body.timeSchedule.length > 0
      ? body.timeSchedule
      : mapSavedRecordSchedule(record);

    const timeSchedule = recalculateTimeSchedule(rawSchedule);

    const bidValidityFrom = body.bidValidityFrom !== undefined
      ? normalizeIsoDate(body.bidValidityFrom)
      : normalizeIsoDate(record?.bid_validity_from);

    const bidValidityTo = body.bidValidityTo !== undefined
      ? normalizeIsoDate(body.bidValidityTo)
      : normalizeIsoDate(record?.bid_validity_to);

    const bidSecurityValidityFrom = body.bidSecurityValidityFrom !== undefined
      ? normalizeIsoDate(body.bidSecurityValidityFrom)
      : normalizeIsoDate(record?.bid_security_validity_from);

    const bidSecurityValidityTo = body.bidSecurityValidityTo !== undefined
      ? normalizeIsoDate(body.bidSecurityValidityTo)
      : normalizeIsoDate(record?.bid_security_validity_to);

    const payload = {
      tenderNumber,
      description,
      timeSchedule,
      bidValidityFrom,
      bidValidityTo,
      bidSecurityValidityFrom,
      bidSecurityValidityTo
    };

    const safeTenderNo = tenderNumber.replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');

    if (format === 'pdf') {
      const pdfBuffer = await generateTimeSchedulePdf(payload);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="Time_Schedule_${safeTenderNo}.pdf"`
      );
      return res.send(pdfBuffer);
    }

    const docxBuffer = await generateTimeScheduleDocx(payload);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Time_Schedule_${safeTenderNo}.docx"`
    );
    return res.send(docxBuffer);
  } catch (err) {
    next(err);
  }
};
