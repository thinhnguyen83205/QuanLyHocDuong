const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const EXPIRES_IN = '20m';

/**
 * @param {{ id: number, email?: string, role: string | { name: string } }} user
 * @param {Record<string, unknown>} [extraClaims] — ví dụ { studentCode }
 */
function signAuthToken(user, extraClaims = {}) {
  const roleName = typeof user.role === 'string' ? user.role : user.role?.name;
  return jwt.sign(
    {
      sub: user.id,
      email: user.email || '',
      role: roleName,
      ...extraClaims,
    },
    SECRET,
    { expiresIn: EXPIRES_IN },
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, SECRET);
}

module.exports = { signAuthToken, verifyAuthToken, SECRET };
