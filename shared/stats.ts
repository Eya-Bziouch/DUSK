import { addDays, dayKey, dayStart, HOUR, MINUTE, splitByDay } from './time';
import type { StudyPiece } from './types';

/** Studied time per subject, per local day. */
export type DayTotals = Map<string, Map<number, number>>;

export function totalsByDay(pieces: readonly StudyPiece[]): DayTotals {
  const days: DayTotals = new Map();
  for (const p of pieces) {
    for (const [day, parts] of splitByDay([p], p.end)) {
      const subjects = days.get(day) ?? new Map<number, number>();
      const ms = parts.reduce((sum, x) => sum + x.to - x.from, 0);
      subjects.set(p.subjectId, (subjects.get(p.subjectId) ?? 0) + ms);
      days.set(day, subjects);
    }
  }
  return days;
}

export const sum = (values: Iterable<number>) => [...values].reduce((a, b) => a + b, 0);

/** Studied time between two moments. */
export function studiedBetween(pieces: readonly StudyPiece[], from: number, to: number): number {
  return sum(pieces.map((p) => Math.max(0, Math.min(p.end, to) - Math.max(p.start, from))));
}

/** The Monday of the week that contains a day. */
export function monday(day: string): string {
  return addDays(day, -((new Date(dayStart(day)).getDay() + 6) % 7));
}

export interface Comparison {
  current: number;
  /** The previous period up to the same point, so an unfinished day or week compares fairly. */
  previous: number;
}

export function compare(pieces: readonly StudyPiece[], now: number): Record<'day' | 'week' | 'month', Comparison> {
  const today = dayKey(now);
  const time = new Date(now);
  /** The same clock time on another day, also when the clocks changed in between. */
  const sameTime = (day: string) => {
    const d = new Date(dayStart(day));
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), time.getHours(), time.getMinutes(), time.getSeconds()).getTime();
  };
  const between = (start: string, previousStart: string, previousPoint: number): Comparison => ({
    current: studiedBetween(pieces, dayStart(start), now),
    previous: studiedBetween(pieces, dayStart(previousStart), previousPoint),
  });
  const week = monday(today);
  const month = `${today.slice(0, 7)}-01`;
  const lastOfPrevious = addDays(month, -1);
  const previousMonth = `${lastOfPrevious.slice(0, 7)}-01`;
  const sameDay = addDays(previousMonth, Number(today.slice(8)) - 1);
  return {
    day: between(today, addDays(today, -1), sameTime(addDays(today, -1))),
    week: between(week, addDays(week, -7), sameTime(addDays(today, -7))),
    // The 31st has no equal in a shorter month: compare with that whole month.
    month: between(month, previousMonth, sameDay > lastOfPrevious ? dayStart(month) : sameTime(sameDay)),
  };
}

export interface Streak {
  current: number;
  longest: number;
}

/** Consecutive days. A streak is still alive while today is not over. */
export function streak(days: Iterable<string>, today: string): Streak {
  const set = new Set([...days].filter((d) => d <= today));
  let longest = 0;
  for (const day of set) {
    if (set.has(addDays(day, -1))) continue;
    let length = 1;
    while (set.has(addDays(day, length))) length++;
    longest = Math.max(longest, length);
  }
  let current = 0;
  for (let day = set.has(today) ? today : addDays(today, -1); set.has(day); day = addDays(day, -1)) current++;
  return { current, longest };
}

/** Studied time in each hour of the day, from 0 to 23. */
export function hourTotals(pieces: readonly StudyPiece[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const p of pieces) {
    for (let from = p.start; from < p.end; ) {
      const d = new Date(from);
      const intoHour = d.getMinutes() * MINUTE + d.getSeconds() * 1000 + d.getMilliseconds();
      const to = Math.min(p.end, from + HOUR - intoHour);
      hours[d.getHours()]! += to - from;
      from = to;
    }
  }
  return hours;
}

/** Keeps only the time inside a period. */
export function clip(pieces: readonly StudyPiece[], from: number, to: number): StudyPiece[] {
  return pieces
    .map((p) => ({ ...p, start: Math.max(p.start, from), end: Math.min(p.end, to) }))
    .filter((p) => p.end > p.start);
}

export interface Bucket {
  /** First day of the bar. */
  day: string;
  days: number;
  totals: Map<number, number>;
}

const MAX_DAILY_BARS = 92;

/** One bar per day, or per week when there would be too many bars to read. */
export function buckets(totals: DayTotals, from: string, to: string): Bucket[] {
  const list: Bucket[] = [];
  const weekly = addDays(from, MAX_DAILY_BARS) <= to;
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (!weekly || list.length === 0 || monday(day) === day) list.push({ day, days: 0, totals: new Map() });
    const bucket = list.at(-1)!;
    bucket.days++;
    for (const [subject, ms] of totals.get(day) ?? []) bucket.totals.set(subject, (bucket.totals.get(subject) ?? 0) + ms);
  }
  return list;
}

const STEPS = [5, 10, 15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 5760, 10080].map((m) => m * MINUTE);

/** Round axis values that cover a duration in at most four steps. */
export function durationTicks(max: number): number[] {
  const step = STEPS.find((s) => max / s <= 4) ?? Math.ceil(max / 4 / HOUR) * HOUR;
  return Array.from({ length: Math.max(1, Math.ceil(max / step)) + 1 }, (_, i) => i * step);
}

/** The weeks of the last year, oldest first, each from Monday to Sunday. */
export function yearWeeks(today: string): string[][] {
  const start = addDays(monday(today), -52 * 7);
  return Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** 0 for nothing, then under 1, 2 and 4 hours, then more. */
export function heatLevel(ms: number): number {
  if (ms <= 0) return 0;
  return ms < HOUR ? 1 : ms < 2 * HOUR ? 2 : ms < 4 * HOUR ? 3 : 4;
}


/** A flower opens on the desk after each stretch of this length. */
export const FLOWER_MS = 25 * MINUTE;

export interface Plot {
  day: string;
  ms: number;
  /** From just above 0 to 1, which a day of four hours reaches. 0 is grass. */
  size: number;
}

/** Every day of the month of `today`. */
export function gardenOf(totals: DayTotals, today: string): Plot[] {
  const month = today.slice(0, 7);
  const plots: Plot[] = [];
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) {
    const ms = sum(totals.get(day)?.values() ?? []);
    plots.push({ day, ms, size: Math.min(1, ms / (4 * HOUR)) });
  }
  return plots;
}
