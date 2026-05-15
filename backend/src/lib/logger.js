/**
 * Wrapper logger tối giản — sau này có thể thay bằng pino/winston mà không
 * phải sửa toàn bộ call site. In ra console với cờ NODE_ENV để dễ silence trong test.
 */

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

function format(level, msg, meta) {
  if (isProd) {
    return JSON.stringify({ level, msg, ...(meta && { meta }), time: new Date().toISOString() });
  }
  return meta ? `[${level}] ${msg}` : `[${level}] ${msg}`;
}

const logger = {
  /** @param {string} msg @param {Record<string, unknown>} [meta] */
  info(msg, meta) {
    if (isTest) return;
    console.log(format('info', msg, meta), meta ?? '');
  },
  /** @param {string} msg @param {Record<string, unknown>} [meta] */
  warn(msg, meta) {
    if (isTest) return;
    console.warn(format('warn', msg, meta), meta ?? '');
  },
  /** @param {string} msg @param {unknown} [err] */
  error(msg, err) {
    if (isTest) return;
    console.error(format('error', msg), err ?? '');
  },
  /** @param {string} msg @param {Record<string, unknown>} [meta] */
  debug(msg, meta) {
    if (isProd || isTest) return;
    console.debug(format('debug', msg, meta), meta ?? '');
  },
};

module.exports = { logger };
