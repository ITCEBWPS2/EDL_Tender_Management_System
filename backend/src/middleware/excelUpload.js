const multer = require('multer');
const path = require('path');
const { MAX_FILE_SIZE_BYTES, MAX_FILE_SIZE_MB, EXT_TO_MIME_MAP } = require('../config/upload');

const storage = multer.memoryStorage();

const allowedExcelExtensions = ['.xlsx', '.xls', '.csv'];

const excelUpload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES
  },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    if (!allowedExcelExtensions.includes(extension)) {
      const err = new Error('Invalid file type. Allowed: Excel (.xlsx, .xls, .csv).');
      err.code = 'INVALID_FILE_TYPE';
      err.status = 415;
      return cb(err);
    }

    const expectedMimes = EXT_TO_MIME_MAP[extension];
    if (expectedMimes && !expectedMimes.includes(mime) && mime !== 'application/octet-stream') {
      const err = new Error('Invalid file type. Allowed: Excel (.xlsx, .xls, .csv).');
      err.code = 'INVALID_FILE_TYPE';
      err.status = 415;
      return cb(err);
    }

    cb(null, true);
  }
});

module.exports = excelUpload;
