const multer = require('multer');
const { MAX_FILE_SIZE_MB } = require('../config/upload');

module.exports = (err, req, res, next) => {
  console.error('Express Error:', err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        message: `File is too large. Maximum allowed size is ${MAX_FILE_SIZE_MB} MB.`
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'Unexpected file field or too many files uploaded.'
      });
    }
    return res.status(400).json({ message: `Upload error: ${err.message}` });
  }

  if (err.code === 'INVALID_FILE_TYPE' || err.status === 415) {
    return res.status(415).json({
      message: err.message || 'Invalid file type. Allowed: PDF, Excel (xls, xlsx, csv), Images (jpg, jpeg, png, webp).'
    });
  }

  if (err.name === 'ValidationError') {
    const msg = err.message.replace(/tender_number/g, 'tenderNumber');
    return res.status(400).json({ message: msg });
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ message: err.message || 'Client Error' });
  }
  return res.status(500).json({ message: 'An unexpected error occurred' });
};
