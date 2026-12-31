export const todayDateString = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatSlotRange = (slot) => {
  const hour = Number(slot.slice(0, 2));
  const next = String(hour + 1).padStart(2, '0');
  return `${slot} – ${next}:00`;
};
