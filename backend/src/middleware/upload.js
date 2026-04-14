const multer = require('multer');
const { AppError } = require('../errors/AppError');

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    const name = String(file.originalname || '').toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      cb(null, true);
      return;
    }
    cb(new AppError('Chỉ chấp nhận file .xlsx hoặc .xls', 400));
  },
});

module.exports = { excelUpload };
