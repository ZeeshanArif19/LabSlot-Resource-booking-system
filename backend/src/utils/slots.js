// Fixed one-hour booking slots between 09:00 and 17:00.
// A slot is named by its start hour; the last slot (16:00) ends at 17:00.
const FIXED_SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];

const SLOT_START_HOURS = FIXED_SLOTS.map((slot) => Number(slot.slice(0, 2)));

const isValidSlot = (slot) => FIXED_SLOTS.includes(slot);

// Calendar date as YYYY-MM-DD (server local date).
const toDateString = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// A date string is valid when it matches YYYY-MM-DD and round-trips through Date.
const isValidDateString = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
};

const todayString = () => toDateString(new Date());

// True when the booking date is strictly before today.
const isPastDate = (dateString) => dateString < todayString();

// True when the slot's start hour has already passed on the given date.
const isPastSlotToday = (dateString, slot) => {
  if (dateString !== todayString()) return false;
  const startHour = Number(slot.slice(0, 2));
  return new Date().getHours() >= startHour;
};

// Compose the unique key for an active (PENDING/APPROVED) booking slot.
const makeSlotKey = (resourceId, bookingDate, timeSlot) => `${resourceId}:${bookingDate}:${timeSlot}`;

module.exports = {
  FIXED_SLOTS,
  SLOT_START_HOURS,
  isValidSlot,
  toDateString,
  isValidDateString,
  todayString,
  isPastDate,
  isPastSlotToday,
  makeSlotKey,
};
