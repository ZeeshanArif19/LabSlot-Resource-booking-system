const CAMPUS_TIMEZONE = 'Asia/Kolkata';

const campusDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMPUS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const todayDateString = (now = new Date()) => {
  const parts = {};
  for (const part of campusDateFormatter.formatToParts(now)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const formatSlotRange = (slot) => {
  const hour = Number(slot.slice(0, 2));
  const next = String(hour + 1).padStart(2, '0');
  return `${slot} – ${next}:00`;
};
