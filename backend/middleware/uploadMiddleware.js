import multer from 'multer';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const storage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new Error('Only JPG, PNG, WebP images and PDF documents are allowed.');
    err.statusCode = 400;
    return cb(err, false);
  }
  cb(null, true);
}

export const uploadDocumentsMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per document
    files: 5,
  },
});
