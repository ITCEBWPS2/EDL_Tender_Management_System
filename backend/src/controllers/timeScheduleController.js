const mongoose = require('mongoose');
const Record = require('../models/Record');
const {
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');
const { generateTimeScheduleDocx } = require('../utils/timeScheduleDocxGenerator');
const { generateTimeSchedulePdf } = require('../utils/timeSchedulePdfGenerator');
const { generateTimeScheduleExcel } = require('../utils/timeScheduleExcelGenerator');

/**
 * GET / POST /api/tenders/:id/time-schedule/download?format=docx|pdf
 * Supports unsaved screen state via POST body, or saved record via GET.
 */
exports.downloadTimeSchedule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const format = String(req.query.format || req.body?.format || 'xlsx').toLowerCase();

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

    const rawSchedule = body.timeSchedule
      ? normalizeTimeScheduleInput(body.timeSchedule, {
          bidStartDate: record?.bid_start_date,
          paperNoticeDate: record?.paper_notice_date,
          bidOpenDate: record?.bid_open_date,
          bidClosingDate: record?.bid_closing_date,
          fileSentToTecDate: record?.file_sent_to_tec_date,
          bidValidityFrom: record?.bid_validity_from,
          bidValidityTo: record?.bid_validity_to,
          bidSecurityValidityFrom: record?.bid_security_validity_from,
          bidSecurityValidityTo: record?.bid_security_validity_to
        })
      : normalizeTimeScheduleInput(record?.time_schedule, {
          bidStartDate: record?.bid_start_date,
          paperNoticeDate: record?.paper_notice_date,
          bidOpenDate: record?.bid_open_date,
          bidClosingDate: record?.bid_closing_date,
          fileSentToTecDate: record?.file_sent_to_tec_date,
          bidValidityFrom: record?.bid_validity_from,
          bidValidityTo: record?.bid_validity_to,
          bidSecurityValidityFrom: record?.bid_security_validity_from,
          bidSecurityValidityTo: record?.bid_security_validity_to
        });

    const timeSchedule = recalculateTimeSchedule(rawSchedule);

    const payload = {
      tenderNumber,
      description,
      timeSchedule,
      bidValidityFrom: timeSchedule.bidValidity?.from || normalizeIsoDate(record?.bid_validity_from),
      bidValidityTo: timeSchedule.bidValidity?.to || normalizeIsoDate(record?.bid_validity_to),
      bidSecurityValidityFrom: timeSchedule.bidSecurityValidity?.from || normalizeIsoDate(record?.bid_security_validity_from),
      bidSecurityValidityTo: timeSchedule.bidSecurityValidity?.to || normalizeIsoDate(record?.bid_security_validity_to)
    };

    const safeTenderNo = tenderNumber.replace(/\//g, '-').replace(/[^a-zA-Z0-9._-]/g, '_');

    if (format === 'xlsx' || format === 'excel') {
      if (!tenderNumber || /\/xxxx$/i.test(tenderNumber) || /\/$/.test(tenderNumber)) {
        return res.status(400).json({ message: 'Tender Number is incomplete. Please enter the sequence number before generating.' });
      }
      const xlsxBuffer = await generateTimeScheduleExcel(payload);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="Time_Schedule_${safeTenderNo}.xlsx"`
      );
      return res.send(xlsxBuffer);
    }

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
