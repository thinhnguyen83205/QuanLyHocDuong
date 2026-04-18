/** @type {import('ioredis').default | null | undefined} */
let client;

/**
 * Client Redis tùy chọn — bật bằng REDIS_URL (vd redis://localhost:6379).
 * Không có biến môi trường → null (export job dùng bộ nhớ trong process).
 */
function getRedis() {
  const url = process.env.REDIS_URL;
  if (!url || String(url).trim() === '') {
    return null;
  }
  if (client === undefined) {
    try {
      const IORedis = require('ioredis');
      client = new IORedis(String(url).trim(), {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
      });
      client.on('error', (err) => {
        console.error(JSON.stringify({ level: 'error', type: 'redis_error', message: String(err?.message || err) }));
      });
    } catch (e) {
      console.error(JSON.stringify({ level: 'warn', type: 'redis_disabled', message: String(e?.message || e) }));
      client = null;
    }
  }
  return client;
}

module.exports = { getRedis };
