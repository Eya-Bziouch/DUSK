export const longDate = (time: number) =>
  new Date(time).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** 27 Dec, or 27 Dec 2025 for another year. */
export function shortDate(time: number, now = Date.now()): string {
  const d = new Date(time);
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year });
}
