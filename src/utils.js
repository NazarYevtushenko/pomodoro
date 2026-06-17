// Small helpers: ids, dates, formatting.

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ---- Date helpers (all work on local time) ----

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function isSameDay(a, b) {
  if (!a || !b) return false;
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

// Monday-based start of week
export function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const day = (x.getDay() + 6) % 7; // 0 = Monday
  return addDays(x, -day);
}

export function isToday(d) {
  return isSameDay(d, new Date());
}

export function isTomorrow(d) {
  return isSameDay(d, addDays(new Date(), 1));
}

export function isThisWeek(d) {
  if (!d) return false;
  const start = startOfWeek();
  const end = addDays(start, 7);
  const t = new Date(d).getTime();
  return t >= start.getTime() && t < end.getTime();
}

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// "9 Jun"
export function formatShortDate(d) {
  if (!d) return "";
  const x = new Date(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]}`;
}

// "Tue, 9 Jun"
export function formatLongDate(d) {
  if (!d) return "None";
  const x = new Date(d);
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][x.getDay()];
  return `${wd}, ${x.getDate()} ${MONTHS[x.getMonth()]}`;
}

// yyyy-mm-dd for <input type=date>
export function toDateInput(d) {
  if (!d) return "";
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${day}`;
}

// ---- Time formatting ----

// minutes -> "0m" / "1h 32m"
export function formatMinutes(min) {
  min = Math.round(min);
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// seconds -> "25:00"
export function formatClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Escape for safe innerHTML injection.
export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const MONTH_NAMES = MONTHS;
