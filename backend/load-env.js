/**
 * Load backend/.env and override existing process.env (e.g. Windows DATABASE_URL=...5432).
 * Require this once before Prisma / any code that reads DATABASE_URL.
 */
const path = require('path');
require('dotenv').config({
  path: path.join(__dirname, '.env'),
  override: true,
});
