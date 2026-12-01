const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const UPLOAD_DIR = process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'public', 'uploads'));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')),
});
const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif|svg\+xml|x-icon|vnd.microsoft.icon)$/.test(file.mimetype)),
});
// after multer stores a file, also keep a copy in persistent storage (Vercel Blob) when enabled
const { saveUploads } = require('./persist');
const keep = (req, res, next) => { const files = [].concat(req.files || [], req.file ? [req.file] : []); if (!files.length) return next(); saveUploads(files).then(() => next(), next); };
const wrapped = {
  any: (...a) => [upload.any(...a), keep],
  single: (...a) => [upload.single(...a), keep],
  array: (...a) => [upload.array(...a), keep],
  fields: (...a) => [upload.fields(...a), keep],
};
module.exports = wrapped;
module.exports.UPLOAD_DIR = UPLOAD_DIR;
