// Campus timezone used for all date-only and slot-start comparisons.
const CAMPUS_TIMEZONE = 'Asia/Kolkata';

// Fixed one-hour booking slots between 09:00 and 17:00 in Asia/Kolkata.
// A slot is named by its start hour; the last slot (16:00) ends at 17:00.
const FIXED_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

const SLOT_START_HOURS = FIXED_SLOTS.map((slot) => Number(slot.slice(0, 2)));

// Reusable formatter pinned to Asia/Kolkata so results never depend on server TZ.
const campusFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPUS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const isValidSlot = (slot) => FIXED_SLOTS.includes(slot);

// Extract calendar date and 24-hour clock components in Asia/Kolkata.
const getCampusDateTimeParts = (date = new Date()) => {
  const parts = {};
  for (const part of campusFormatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  // Guard against any runtime emitting '24' for midnight.
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  const second = Number(parts.second);
  const dateString = `${parts.year}-${parts.month}-${parts.day}`;

  return { dateString, year, month, day, hour, minute, second };
};

// Calendar date as YYYY-MM-DD in Asia/Kolkata.
const toDateString = (date = new Date()) => getCampusDateTimeParts(date).dateString;

// Validate a YYYY-MM-DD string using pure UTC calendar math (no local TZ shifts).
const isValidDateString = (value) => {
  if (typeof value !== 'string') return false;
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
};

// Shift a validated YYYY-MM-DD date-only value by whole calendar days without TZ drift.
const addDaysToDateString = (dateString, days) => {
  const match = DATE_RE.exec(dateString);
  if (!match) throw new Error(`Invalid date string: ${dateString}`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const shifted = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(shifted.getUTCFullYear()).padStart(4, '0');
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
};

// Current calendar date in Asia/Kolkata as YYYY-MM-DD.
const todayString = (now = new Date()) => toDateString(now);

// True when the YYYY-MM-DD booking date is strictly before today in Asia/Kolkata.
const isPastDate = (dateString, now = new Date()) => dateString < todayString(now);

// True when the slot's start hour has already started or passed today in Asia/Kolkata.
const isPastSlotToday = (dateString, slot, now = new Date()) => {
  const campus = getCampusDateTimeParts(now);
  if (dateString !== campus.dateString) return false;
  const startHour = Number(slot.slice(0, 2));
  return campus.hour >= startHour;
};

// Single-snapshot check combining isPastDate and isPastSlotToday.
const isSlotInPast = (dateString, slot, now = new Date()) =>
  isPastDate(dateString, now) || isPastSlotToday(dateString, slot, now);

// Compose the unique key for an active (PENDING/APPROVED) booking slot.
const makeSlotKey = (resourceId, bookingDate, timeSlot) => `${resourceId}:${bookingDate}:${timeSlot}`;

module.exports = {
  CAMPUS_TIMEZONE,
  FIXED_SLOTS,
  SLOT_START_HOURS,
  isValidSlot,
  getCampusDateTimeParts,
  toDateString,
  isValidDateString,
  addDaysToDateString,
  todayString,
  isPastDate,
  isPastSlotToday,
  isSlotInPast,
  makeSlotKey,
};
