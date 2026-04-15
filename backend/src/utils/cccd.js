/**
 * Kiểm tra số CCCD (12 số) hoặc CMND cũ (9 số), chỉ chữ số.
 * @param {unknown} raw
 * @returns {string} chuỗi chỉ gồm số
 */
function parseAndValidateCccd(raw) {
  const digits = String(raw ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[^\d]/g, '');
  if (digits.length !== 9 && digits.length !== 12) {
    throw new Error('CCCD/CMND phải gồm 9 hoặc 12 chữ số');
  }
  return digits;
}

module.exports = { parseAndValidateCccd };
