function ageFromBirthDate(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  var parts = value.split('-').map(Number);
  var birth = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (birth.getUTCFullYear() !== parts[0] || birth.getUTCMonth() !== parts[1] - 1 || birth.getUTCDate() !== parts[2]) return null;
  var current = today || new Date();
  if (birth > current) return null;
  var age = current.getUTCFullYear() - parts[0];
  if (current.getUTCMonth() + 1 < parts[1] || (current.getUTCMonth() + 1 === parts[1] && current.getUTCDate() < parts[2])) age--;
  return age;
}

function cleanName(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLength || 60);
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isEmailAddress(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '');
}

function emailMatches(expected, actual) {
  var expectedEmail = normalizeEmail(expected);
  var actualEmail = normalizeEmail(actual);
  return isEmailAddress(expectedEmail) && isEmailAddress(actualEmail) && expectedEmail === actualEmail;
}

function isStrongPassword(value) {
  return typeof value === 'string' && value.length >= 12 && value.length <= 128
    && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}

module.exports = {
  ageFromBirthDate: ageFromBirthDate,
  cleanName: cleanName,
  normalizeEmail: normalizeEmail,
  isEmailAddress: isEmailAddress,
  emailMatches: emailMatches,
  isStrongPassword: isStrongPassword
};