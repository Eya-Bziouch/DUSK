import { FLOWER_MS } from '../../shared/stats';
import { WATER_AFTER, type Mood } from '../companion/brain';
import { elapsed, HOUR, MINUTE } from '../../shared/time';
import { phaseEnd, phaseOf } from '../../shared/timer';
import type { Session, TimerState } from '../../shared/types';

/** What the timer means for the scene. Everything here only reads the session. */

export function moodOf({ active, needsRecovery }: Pick<TimerState, 'active' | 'needsRecovery'>, finished: boolean, now: number): Mood {
  if (!active) return finished ? 'done' : 'idle';
  if (needsRecovery) return 'paused';
  const { name } = phaseOf(active, now);
  if (name === 'break') return 'break';
  // Nothing is running: it waits for you, looking around.
  if (name === 'breakOver' || name === 'timeUp') return 'idle';
  return active.status === 'running' ? 'studying' : 'paused';
}

/** A pause this long counts as a break from studying. */
const REAL_BREAK = 5 * MINUTE;

/** When 50 minutes without a real break are reached. Null when paused, or when the focus ends around then anyway. */
export function waterAt(session: Session | null): number | null {
  const open = session?.segments.at(-1);
  if (!session || !open || open.end !== null) return null;
  let studied = 0;
  let next = open.start;
  for (const segment of session.segments.slice(0, -1).reverse()) {
    if (segment.end === null || next - segment.end >= REAL_BREAK) break;
    studied += segment.end - segment.start;
    next = segment.start;
  }
  const at = open.start + WATER_AFTER - studied;
  const end = phaseEnd(session);
  return end !== null && end < at + MINUTE ? null : at;
}

export interface CandleState {
  /** How much is left, from 1 to 0. */
  left: number;
  flame: 'lit' | 'low' | 'out';
}
const STEPS = 200;

/** The candle shows the time left. For a stopwatch it burns down in an hour, and then a new one takes its place. */
export function candleOf(session: Session | null, mood: Mood, now: number): CandleState {
  if (!session) return { left: 1, flame: 'out' };
  const { name, ms } = phaseOf(session, session.endedAt ?? now);
  const flame = mood === 'studying' ? 'lit' : mood === 'paused' ? 'low' : 'out';
  const left = name === 'stopwatch' ? 1 - (ms % HOUR) / HOUR : name === 'focus' || name === 'countdown' ? ms / session.plan!.targetMs : 0;
  // In steps, so the scene is only drawn again when there is something to see.
  return { left: Math.min(1, Math.ceil(left * STEPS) / STEPS), flame };
}

export const FLOWERS = 8;
/** One flower opens for every 25 minutes studied today. */
export const flowersOf = (studiedToday: number) => Math.min(FLOWERS, Math.floor(studiedToday / FLOWER_MS));

export const SKIES = ['dawn', 'day', 'dusk', 'night'] as const;
export type Sky = (typeof SKIES)[number];
export function skyOf(at: Date): Sky {
  const hour = at.getHours();
  if (hour < 6 || hour >= 20) return 'night';
  if (hour < 9) return 'dawn';
  return hour < 17 ? 'day' : 'dusk';
}

export const studiedIn = (session: Session) => elapsed(session.segments, session.endedAt ?? session.startedAt);
