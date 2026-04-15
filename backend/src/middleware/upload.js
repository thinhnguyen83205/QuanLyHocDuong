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

const DOC_IMAGE_MAX = 8 * 1024 * 1024;

const studentProfileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: DOC_IMAGE_MAX, files: 6 },
  fileFilter(req, file, cb) {
    const name = String(file.originalname || '').toLowerCase();
    if (/\.(pdf|jpe?g|png|webp)$/i.test(name)) {
      cb(null, true);
      return;
    }
    cb(new AppError('File giấy tờ chỉ nhận .pdf, .jpg, .jpeg, .png, .webp', 400));
  },
});

const teacherProfileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: DOC_IMAGE_MAX, files: 8 },
  fileFilter(req, file, cb) {
    const name = String(file.originalname || '').toLowerCase();
    if (/\.(pdf|jpe?g|png|webp)$/i.test(name)) {
      cb(null, true);
      return;
    }
    cb(new AppError('File hồ sơ giáo viên chỉ nhận .pdf, .jpg, .jpeg, .png, .webp', 400));
  },
});

module.exports = { excelUpload, studentProfileUpload, teacherProfileUpload, DOC_IMAGE_MAX };
