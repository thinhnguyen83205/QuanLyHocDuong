const { AppError } = require('../errors/AppError');

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse một chuỗi YYYY-MM-DD thành Date 00:00 UTC. Trả về `null` nếu không khớp.
 * @param {string|null|undefined} raw
 * @returns {Date|null}
 */
function parseDateOnlyUtc(raw) {
  const m = DATE_ONLY_RE.exec(String(raw || '').trim());
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/**
 * Như `parseDateOnlyUtc` nhưng ném `AppError(400)` khi sai định dạng.
 * @param {string} raw
 * @param {string} [field='date']
 */
function parseDateOnlyUtcOrThrow(raw, field = 'date') {
  const d = parseDateOnlyUtc(raw);
  if (!d) {
    throw new AppError(`${field} không hợp lệ (dùng YYYY-MM-DD)`, 400);
  }
  return d;
}

/**
 * Liệt kê toàn bộ ngày UTC từ `start` đến `end` (bao gồm 2 đầu).
 * @param {Date} start
 * @param {Date} end
 * @returns {Date[]}
 */
function eachUtcDateInclusive(start, end) {
  const t0 = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const t1 = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const out = [];
  for (let t = t0; t <= t1; t += 86_400_000) {
    out.push(new Date(t));
  }
  return out;
}

/** Trả về YYYY-MM-DD theo UTC của hôm nay. */
function todayUtcDateString() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Format `Date` thành ISO YYYY-MM-DD (cắt phần giờ).
 * @param {Date} d
 */
function toDateOnlyISO(d) {
  return d.toISOString().slice(0, 10);
}

module.exports = {
  parseDateOnlyUtc,
  parseDateOnlyUtcOrThrow,
  eachUtcDateInclusive,
  todayUtcDateString,
  toDateOnlyISO,
};
