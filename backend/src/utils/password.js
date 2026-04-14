const bcrypt = require('bcrypt');
const crypto = require('crypto');

const SALT_ROUNDS = 12;

/**
 * Hash mật khẩu (bcrypt) — dùng khi tạo/đặt lại tài khoản.
 * @param {string} plain
 */
async function hashPassword(plain) {
  return bcrypt.hash(String(plain), SALT_ROUNDS);
}

/**
 * Xác thực mật khẩu: bcrypt hoặc legacy SHA-256 (hex) để tương thích DB cũ.
 * @param {string} plain
 * @param {string} stored
 */
async function verifyPassword(plain, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const s = String(plain);
  if (stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$')) {
    return bcrypt.compare(s, stored);
  }
  const legacy = crypto.createHash('sha256').update(s, 'utf8').digest('hex');
  return legacy === stored;
}

function needsRehash(stored) {
  if (!stored || typeof stored !== 'string') return true;
  return !(stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$'));
}

module.exports = { hashPassword, verifyPassword, needsRehash };
