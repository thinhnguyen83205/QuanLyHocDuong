const path = require('path');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');
const ALLOWED_EXT = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);

function getUploadRoot() {
  return UPLOAD_ROOT;
}

/**
 * Đường dẫn public phục vụ qua express.static('/uploads').
 * @param {string|null|undefined} storedRelative
 */
function publicUrlForStoredPath(storedRelative) {
  if (!storedRelative) return null;
  const s = String(storedRelative).replace(/\\/g, '/');
  return `/uploads/${s}`;
}

/**
 * Kiểm tra & trả về extension an toàn (lowercase) hoặc ném lỗi nếu không hợp lệ.
 * @param {string} originalname
 */
function safeExt(originalname) {
  const ext = path.extname(String(originalname || '')).toLowerCase();
  if (!ext || !ALLOWED_EXT.has(ext)) {
    throw new Error(`Định dạng file không hợp lệ (chấp nhận: ${[...ALLOWED_EXT].join(', ')})`);
  }
  return ext;
}

module.exports = {
  UPLOAD_ROOT,
  ALLOWED_EXT,
  getUploadRoot,
  publicUrlForStoredPath,
  safeExt,
};
