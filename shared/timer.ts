import { elapsed, MINUTE } from './time';
import type { Session } from './types';

/** Allowed lengths, in minutes. */
export const LIMITS = { focus: [1, 180], break: [1, 60], countdown: [1, 600] } as const;

/** What the timer shows right now. `ms` counts up for the stopwatch and down for the rest. */
export interface Phase {
  name: 'stopwatch' | 'focus' | 'break' | 'breakOver' | 'countdown' | 'timeUp';
  ms: number;
}

/** When the current countdown reaches zero, or null when nothing is counting down. */
export function phaseEnd({ plan, segments }: Session): number | null {
  if (!plan) return null;
  if (plan.breakStartedAt !== null) return plan.breakStartedAt + plan.breakMs;
  const open = segments.find((s) => s.end === null);
  if (!open) return null;
  return open.start + plan.targetMs - (elapsed(segments, open.start) - plan.baseMs);
}

export function phaseOf(session: Session, now: number): Phase {
  const { kind, plan, segments } = session;
  if (!plan) return { name: 'stopwatch', ms: elapsed(segments, now) };
  if (plan.breakStartedAt !== null) {
    const ms = Math.max(0, plan.breakStartedAt + plan.breakMs - now);
    return { name: ms > 0 ? 'break' : 'breakOver', ms };
  }
  const ms = Math.max(0, plan.targetMs - (elapsed(segments, now) - plan.baseMs));
  if (kind === 'pomodoro') return { name: 'focus', ms };
  return { name: ms > 0 ? 'countdown' : 'timeUp', ms };
}

export function checkMinutes(value: number, [min, max]: readonly [number, number]): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Choose a length between ${min} and ${max} minutes.`);
  }
  return value * MINUTE;
}
