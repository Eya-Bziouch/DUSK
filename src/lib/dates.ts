import { addDays, dayKey, dayStart } from '../../shared/time';

export const longDate = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** 27 Dec, or 27 Dec 2025 for another year. */
export function shortDate(time: number, now = Date.now()): string {
  const d = new Date(time);
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year });
}

export const clockTime = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Today, Tomorrow, Yesterday, or a short date. `key` is YYYY-MM-DD. */
export function dayLabel(key: string, now: number, long = false): string {
  const today = dayKey(now);
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  if (!long) return shortDate(dayStart(key), now);
  const year = key.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return new Date(dayStart(key)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year });
}
