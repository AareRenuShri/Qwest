export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function addDays(key: string, delta: number): string {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getDayOfWeek(key: string): number {
  return parseDateKey(key).getDay();
}

export function formatReadableDate(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(key: string): string {
  return parseDateKey(key).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getWeekDates(anchorKey: string): string[] {
  const dt = parseDateKey(anchorKey);
  const day = dt.getDay(); // 0=Sun
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt);
  monday.setDate(dt.getDate() + diffToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toDateKey(d);
  });
}

export function getMonthDates(year: number, monthZeroIndexed: number): string[] {
  const result: string[] = [];
  const d = new Date(year, monthZeroIndexed, 1);
  while (d.getMonth() === monthZeroIndexed) {
    result.push(toDateKey(d));
    d.setDate(d.getDate() + 1);
  }
  return result;
}

export function getLastNDays(endKey: string, n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    days.push(addDays(endKey, -i));
  }
  return days;
}

export function getGreeting(): { text: string; period: 'morning' | 'afternoon' | 'evening' | 'night' } {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'Good Morning', period: 'morning' };
  if (h >= 12 && h < 17) return { text: 'Good Afternoon', period: 'afternoon' };
  if (h >= 17 && h < 21) return { text: 'Good Evening', period: 'evening' };
  return { text: 'Cozy Night', period: 'night' };
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Extracts a normalized YYYY-MM-DD deadline date from either `deadlineDate`
 * or a `deadline` string (supporting YYYY-MM-DD, DD/MM/YYYY, and DD-MM-YYYY).
 */
export function parseDeadlineDate(deadlineDate?: string, deadline?: string): string | null {
  if (deadlineDate && /^\d{4}-\d{2}-\d{2}$/.test(deadlineDate.trim())) {
    return deadlineDate.trim();
  }
  const raw = (deadline || '').trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dmy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${yyyy}-${mm}-${dd}`;
  }
  return null;
}
