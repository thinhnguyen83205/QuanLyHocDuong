require('../../load-env');
// Force using workspace-level generated Prisma Client to avoid stale
// backend-local node_modules client missing newer models (e.g. ScoreEntry).
const { PrismaClient } = require('../../../node_modules/@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
