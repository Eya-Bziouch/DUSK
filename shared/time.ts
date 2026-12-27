import type { Gap, Segment, Session } from './types';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

/** Total studied time, always derived from timestamps so it cannot drift. */
export function elapsed(segments: readonly Segment[], now: number): number {
  return segments.reduce((sum, s) => sum + Math.max(0, (s.end ?? now) - s.start), 0);
}

/** Removes a period from the segments, splitting any segment that contains it. */
export function cutGap(segments: readonly Segment[], gap: Gap): Segment[] {
  return segments.flatMap((s) => {
    const end = s.end ?? Infinity;
    if (end <= gap.from || s.start >= gap.to) return [s];
    const parts: Segment[] = [];
    if (s.start < gap.from) parts.push({ start: s.start, end: gap.from });
    if (end > gap.to) parts.push({ start: gap.to, end: s.end });
    return parts;
  });
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight that ends the day containing `time`. Safe on 23 and 25 hour days. */
export function nextMidnight(time: number): number {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

export function startOfDay(time: number): number {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Local midnight at the start of a YYYY-MM-DD day. */
export function dayStart(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).getTime();
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + days).getTime());
}

/** `month` is YYYY-MM. */
export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return dayKey(new Date(y, m - 1 + count, 1).getTime()).slice(0, 7);
}

/** The full weeks, Monday to Sunday, that contain a YYYY-MM month. */
export function monthDays(month: string): string[] {
  const first = `${month}-01`;
  const weekday = (new Date(dayStart(first)).getDay() + 6) % 7;
  const days: string[] = [];
  for (let day = addDays(first, -weekday); days.length % 7 !== 0 || day.slice(0, 7) <= month; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Cuts segments at every local midnight and groups the pieces by day. */
export function splitByDay(segments: readonly Segment[], now: number): Map<string, Gap[]> {
  const days = new Map<string, Gap[]>();
  for (const segment of segments) {
    const end = segment.end ?? now;
    let from = segment.start;
    while (from < end) {
      const to = Math.min(end, nextMidnight(from));
      const key = dayKey(from);
      const pieces = days.get(key) ?? [];
      pieces.push({ from, to });
      days.set(key, pieces);
      from = to;
    }
  }
  return days;
}

export interface DayEntry {
  session: Session;
  ms: number;
  pieces: Gap[];
  /** The session began on an earlier day and ran past midnight. */
  continued: boolean;
}

export interface Day {
  key: string;
  total: number;
  entries: DayEntry[];
}

/** Groups sessions by day, newest first. A session that crosses midnight appears on both days. */
export function groupByDay(sessions: readonly Session[], now: number): Day[] {
  const days = new Map<string, Day>();
  for (const session of sessions) {
    const startKey = dayKey(session.startedAt);
    const split = splitByDay(session.segments, now);
    if (split.size === 0) split.set(startKey, []);
    for (const [key, pieces] of split) {
      const day = days.get(key) ?? { key, total: 0, entries: [] };
      const ms = pieces.reduce((sum, p) => sum + p.to - p.from, 0);
      day.total += ms;
      day.entries.push({ session, ms, pieces, continued: key !== startKey });
      days.set(key, day);
    }
  }
  const sorted = [...days.values()].sort((a, b) => b.key.localeCompare(a.key));
  for (const day of sorted) {
    day.entries.sort((a, b) => (b.pieces[0]?.from ?? 0) - (a.pieces[0]?.from ?? 0));
  }
  return sorted;
}

/** 1:05:09 for the running timer. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  return `${hours > 0 ? `${hours}:` : ''}${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
}

/** Counting down, 0:00 must only show once the time is really up. */
export const formatRemaining = (ms: number) => formatClock(Math.ceil(ms / 1000) * 1000);

/** 1h 05m for lists and totals. */
export function formatDuration(ms: number): string {
  if (ms < MINUTE) return `${Math.max(0, Math.floor(ms / 1000))}s`;
  const minutes = Math.floor(ms / MINUTE);
  const h = Math.floor(minutes / 60);
  return h === 0 ? `${minutes}m` : `${h}h ${String(minutes % 60).padStart(2, '0')}m`;
}
