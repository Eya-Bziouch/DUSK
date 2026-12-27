import { dayStart, HOUR, MINUTE } from '../../shared/time';

/** Short axis labels: 30m, 1h, 1h 30m. */
export function axisDuration(ms: number): string {
  if (ms === 0) return '0';
  const h = Math.floor(ms / HOUR);
  const m = Math.round((ms % HOUR) / MINUTE);
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ');
}

export const dayName = (day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(dayStart(day)).toLocaleDateString('en-GB', options);
