// Small, hand-written field validators — no extra dependency.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const isValidEmail = (value) => typeof value === 'string' && EMAIL_RE.test(value.trim());

// Escapes a string so it can be used literally inside a RegExp.
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Clamps a pagination number into range, with a default.
const clampInt = (value, { min, max, fallback }) => {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, min), max);
};

module.exports = { isNonEmptyString, isValidEmail, escapeRegex, clampInt };
