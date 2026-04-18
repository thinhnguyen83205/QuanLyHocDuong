const prisma = require('../lib/prisma');

/**
 * @param {object} p
 * @param {number} [p.userId]
 * @param {string} p.action
 * @param {string} p.entity
 * @param {number} p.entityId
 * @param {import('@prisma/client').Prisma.InputJsonValue} [p.oldValue]
 * @param {import('@prisma/client').Prisma.InputJsonValue} [p.newValue]
 * @param {import('express').Request} [p.req]
 */
async function writeAuditLog(p) {
  try {
    const ip = p.req?.ip || p.req?.socket?.remoteAddress || null;
    await prisma.auditLog.create({
      data: {
        userId: p.userId ?? null,
        action: p.action,
        entity: p.entity,
        entityId: p.entityId,
        oldValue: p.oldValue === undefined ? undefined : p.oldValue,
        newValue: p.newValue === undefined ? undefined : p.newValue,
        ip: ip ? String(ip) : null,
      },
    });
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', type: 'audit_log_failed', message: String(e?.message || e) }));
  }
}

module.exports = { writeAuditLog };
