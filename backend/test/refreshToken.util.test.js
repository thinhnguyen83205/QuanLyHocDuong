const test = require('node:test');
const assert = require('node:assert/strict');
const { hashRefreshToken } = require('../src/services/refreshTokenService');

test('hashRefreshToken is deterministic', () => {
  const a = hashRefreshToken('same-raw-token');
  const b = hashRefreshToken('same-raw-token');
  assert.equal(a, b);
  assert.equal(a.length, 64);
});

test('hashRefreshToken differs for different inputs', () => {
  assert.notEqual(hashRefreshToken('a'), hashRefreshToken('b'));
});
