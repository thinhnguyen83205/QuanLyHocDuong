const crypto = require('crypto');
const { getRedis } = require('../lib/redis');

const memoryJobs = new Map();
const TTL_SEC = 3600;
const KEY = (id) => `exportjob:${id}`;

/**
 * @param {object} job
 */
async function saveJob(id, job) {
  const r = getRedis();
  const payload = JSON.stringify({ ...job, savedAt: new Date().toISOString() });
  if (r) {
    await r.set(KEY(id), payload, 'EX', TTL_SEC);
  } else {
    memoryJobs.set(id, job);
    setTimeout(() => memoryJobs.delete(id), TTL_SEC * 1000);
  }
}

/**
 * @returns {Promise<object|null>}
 */
async function getJob(id) {
  const r = getRedis();
  if (r) {
    const raw = await r.get(KEY(id));
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return memoryJobs.get(id) || null;
}

function newJobId() {
  return crypto.randomUUID();
}

module.exports = { saveJob, getJob, newJobId };
