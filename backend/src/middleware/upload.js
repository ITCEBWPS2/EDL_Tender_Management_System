const multer = require('multer');
const path = require('path');
const {
  MAX_FILE_SIZE_MB,
  MAX_FILE_SIZE_BYTES,
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  EXT_TO_MIME_MAP
} = require('../config/upload');

// Use memoryStorage so file buffers are kept in memory until validated
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  const isExtAllowed = ALLOWED_EXTENSIONS.includes(ext);
  const isMimeAllowed = ALLOWED_MIME_TYPES.includes(mime);

  // Cross-check extension against expected MIME types if mapped
  const expectedMimes = EXT_TO_MIME_MAP[ext];
  const isTypeConsistent = expectedMimes ? expectedMimes.includes(mime) : isMimeAllowed;

  if (isExtAllowed && isMimeAllowed && isTypeConsistent) {
    return cb(null, true);
  }

  const err = new Error(
    'Invalid file type. Allowed: PDF, Excel (xls, xlsx, csv), Images (jpg, jpeg, png, webp).'
  );
  err.code = 'INVALID_FILE_TYPE';
  err.status = 415;
  cb(err, false);
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES
  },
  fileFilter: fileFilter
});

const handleDocumentUpload = (req, res, next) => {
  upload.array('files', 10)(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            message: `File is too large. Maximum allowed size is ${MAX_FILE_SIZE_MB} MB.`
          });
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            message: `Unexpected file field or too many files uploaded. Maximum 10 files allowed.`
          });
        }
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }

      if (err.status === 415 || err.code === 'INVALID_FILE_TYPE') {
        return res.status(415).json({ message: err.message });
      }

      if (err.status && err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ message: err.message });
      }

      return res.status(400).json({ message: err.message || 'Failed to upload document.' });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No files provided. Please select at least one document to upload.' });
    }

    next();
  });
};

module.exports = {
  upload,
  handleDocumentUpload
};
