// Opening hours are stored per day: { open: "08:00", close: "21:00" }, or null when closed.
// 24 hours is stored as 00:00–24:00. A close time before the open time runs past midnight.

// Monday first, the way people read a week
export const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

// same order as Date.getDay()
const DAY_BY_INDEX = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export const ALL_DAY = { open: "00:00", close: "24:00" };

export const DEFAULT_HOURS = {
  mon: { open: "08:00", close: "21:00" },
  tue: { open: "08:00", close: "21:00" },
  wed: { open: "08:00", close: "21:00" },
  thu: { open: "08:00", close: "21:00" },
  fri: { open: "08:00", close: "21:00" },
  sat: { open: "08:00", close: "21:00" },
  sun: null,
};

export const is24h = (day) => day?.open === ALL_DAY.open && day?.close === ALL_DAY.close;

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const todayKey = (now = new Date()) => DAY_BY_INDEX[now.getDay()];

// { open: true, closes: "21:00" } or { open: true, allDay: true } or { open: false }
export function openState(hours, now = new Date()) {
  if (!hours) return null;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const today = hours[DAY_BY_INDEX[now.getDay()]];
  const yesterday = hours[DAY_BY_INDEX[(now.getDay() + 6) % 7]];

  if (today) {
    if (is24h(today)) return { open: true, allDay: true };
    const open = toMinutes(today.open);
    const close = toMinutes(today.close);
    const inside = close > open ? minutes >= open && minutes < close : minutes >= open;
    if (inside) return { open: true, closes: today.close };
  }
  // yesterday's late shift that runs past midnight
  if (yesterday && !is24h(yesterday) && toMinutes(yesterday.close) < toMinutes(yesterday.open) && minutes < toMinutes(yesterday.close)) {
    return { open: true, closes: yesterday.close };
  }
  return { open: false };
}