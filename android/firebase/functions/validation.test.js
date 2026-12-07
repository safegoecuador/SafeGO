const test = require('node:test');
const assert = require('node:assert/strict');
const { ageFromBirthDate, cleanName, normalizeEmail, emailMatches, isStrongPassword } = require('./validation');

test('age check distinguishes the 18th birthday', () => {
  const today = new Date('2026-12-06T12:00:00Z');
  assert.equal(ageFromBirthDate('2008-12-06', today), 18);
  assert.equal(ageFromBirthDate('2008-12-07', today), 17);
});

test('age check rejects invalid and future dates', () => {
  const today = new Date('2026-12-06T12:00:00Z');
  assert.equal(ageFromBirthDate('2020-02-30', today), null);
  assert.equal(ageFromBirthDate('2027-01-01', today), null);
  assert.equal(ageFromBirthDate('', today), null);
});

test('names are trimmed, normalized and bounded', () => {
  assert.equal(cleanName('  Ana   María  '), 'Ana María');
  assert.equal(cleanName('x'.repeat(70)).length, 60);
});

test('password policy requires length, mixed case, number and symbol', () => {
  assert.equal(isStrongPassword('SafeGoClave2026!'), true);
  assert.equal(isStrongPassword('ClaveSegura123'), false);
  assert.equal(isStrongPassword('safegoclave2026!'), false);
  assert.equal(isStrongPassword('SafeGoClave!'), false);
});

test('student email must match the parent invitation email', () => {
  assert.equal(normalizeEmail('  Child@Example.COM '), 'child@example.com');
  assert.equal(emailMatches('Child@Example.com', ' child@example.COM '), true);
  assert.equal(emailMatches('child@example.com', 'other@example.com'), false);
  assert.equal(emailMatches('not-an-email', 'not-an-email'), false);
});