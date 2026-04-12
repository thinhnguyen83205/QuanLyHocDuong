const crypto = require('crypto');

function hashPassword(plain) {
  return crypto.createHash('sha256').update(String(plain), 'utf8').digest('hex');
}

module.exports = { hashPassword };
