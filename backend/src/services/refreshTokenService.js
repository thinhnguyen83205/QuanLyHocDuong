const crypto = require('crypto');
const prisma = require('../lib/prisma');

function hashRefreshToken(raw) {
  return crypto.createHash('sha256').update(String(raw), 'utf8').digest('hex');
}

function parseRefreshTtlMs() {
  const raw = process.env.REFRESH_EXPIRES_IN || '7d';
  const m = String(raw).trim().match(/^(\d+)([dhms])$/i);
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  const mult = u === 'd' ? 86400000 : u === 'h' ? 3600000 : u === 'm' ? 60000 : 1000;
  return n * mult;
}

function generateRawToken() {
  return crypto.randomBytes(48).toString('base64url');
}

/**
 * @param {number} userId
 * @returns {Promise<{ raw: string, expiresAt: Date }>}
 */
async function createRefreshToken(userId) {
  const raw = generateRawToken();
  const tokenHash = hashRefreshToken(raw);
  const expiresAt = new Date(Date.now() + parseRefreshTtlMs());
  await prisma.refreshToken.create({
    data: { tokenHash, userId, expiresAt },
  });
  return { raw, expiresAt };
}

/**
 * @param {string} raw
 * @returns {Promise<import('@prisma/client').User & { role: { name: string } } | null>}
 */
async function consumeRefreshTokenAndLoadUser(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const tokenHash = hashRefreshToken(raw.trim());
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { include: { role: true } } },
  });
  if (!row || row.revoked || row.expiresAt < new Date() || !row.user) return null;
  await prisma.refreshToken.update({
    where: { id: row.id },
    data: { revoked: true },
  });
  return row.user;
}

/**
 * @param {string} raw
 */
async function revokeByRaw(raw) {
  if (!raw || typeof raw !== 'string') return;
  const tokenHash = hashRefreshToken(raw.trim());
  await prisma.refreshToken.updateMany({
    where: { tokenHash },
    data: { revoked: true },
  });
}

/**
 * @param {number} userId
 */
async function revokeAllForUser(userId) {
  await prisma.refreshToken.updateMany({
    where: { userId },
    data: { revoked: true },
  });
}

module.exports = {
  hashRefreshToken,
  createRefreshToken,
  consumeRefreshTokenAndLoadUser,
  revokeByRaw,
  revokeAllForUser,
};
