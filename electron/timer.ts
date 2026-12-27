import { phaseEnd, phaseOf } from '../shared/timer';
import { MINUTE } from '../shared/time';
import type { Gap, Session, StartOptions, TimerEnd, TimerState } from '../shared/types';
import type { Store } from './db/store';

export const TICK_MS = 5_000;
/** A pause between ticks longer than this means the PC slept. */
export const SLEEP_MS = 60_000;

/** Owns the running session. The interface only displays what this says. */
export class Timer {
  private readonly store: Store;
  private readonly now: () => number;
  private readonly onEnd: (end: TimerEnd) => void;
  private needsRecovery: boolean;
  private gap: Gap | null = null;
  private lastTick: number;
  /** The break whose end was already announced. */
  private announcedBreak: number | null = null;

  constructor(store: Store, now: () => number = Date.now, onEnd: (end: TimerEnd) => void = () => undefined) {
    this.store = store;
    this.now = now;
    this.onEnd = onEnd;
    this.needsRecovery = store.recoverInterrupted() !== null;
    this.lastTick = now();
  }

  state(): TimerState {
    return { active: this.store.activeSession(), needsRecovery: this.needsRecovery, gap: this.gap };
  }

  /** Call every few seconds, on suspend and on resume. Returns true when the interface must be updated. */
  tick(): boolean {
    const now = this.now();
    const from = this.lastTick;
    this.lastTick = now;
    if (this.store.activeSession()?.status === 'running') {
      if (now - from > SLEEP_MS) {
        // Sleeping again before answering extends the same question.
        this.gap = { from: this.gap?.from ?? from, to: now };
        return true;
      }
      // While the question is open, a crash must recover to the moment before the sleep.
      if (this.gap) return false;
      if (!this.settle()) {
        this.store.heartbeat();
        return false;
      }
      return true;
    }
    return this.settle();
  }

  /** When `tick` should run next to end a focus, break or countdown on time. */
  nextEnd(): number | null {
    const active = this.store.activeSession();
    if (!active || this.needsRecovery || this.gap) return null;
    if (active.plan?.breakStartedAt != null && active.plan.breakStartedAt === this.announcedBreak) return null;
    return phaseEnd(active);
  }

  start(subjectId: number, topic: string, options?: StartOptions): TimerState {
    this.store.startSession(subjectId, topic, options);
    this.lastTick = this.now();
    return this.state();
  }

  pause(): TimerState {
    this.requireDecisions();
    if (!this.settle()) this.store.pauseSession();
    return this.state();
  }

  /** Continues after a pause. During or after a break, starts the next focus. */
  resume(): TimerState {
    this.requireDecisions();
    const active = this.store.activeSession();
    if (active && phaseOf(active, this.now()).name === 'timeUp') throw new Error('The time is up. Add minutes or stop.');
    this.store.resumeSession();
    this.lastTick = this.now();
    return this.state();
  }

  /** Gives a countdown more time and continues it. */
  extend(minutes: number): TimerState {
    this.requireDecisions();
    this.store.extendCountdown(minutes * MINUTE);
    return this.resume();
  }

  stop(): Session {
    if (this.gap) this.requireDecisions();
    if (!this.needsRecovery) this.settle();
    const session = this.store.stopSession();
    this.needsRecovery = false;
    return session;
  }

  /** Continues an interrupted session. The time the app was closed is not counted. */
  acceptRecovery(): TimerState {
    this.needsRecovery = false;
    const active = this.store.activeSession();
    if (active && phaseOf(active, this.now()).name === 'timeUp') return this.state();
    return this.resume();
  }

  resolveGap(keep: boolean): TimerState {
    if (this.gap && !keep) this.store.removeGap(this.gap);
    this.gap = null;
    if (!this.settle()) this.store.heartbeat();
    return this.state();
  }

  /** Ends whatever has reached zero, at the exact moment it did. Returns true when something ended. */
  private settle(): boolean {
    let ended: TimerEnd | null = null;
    for (let at = this.nextEnd(); at !== null && at <= this.now(); at = this.nextEnd()) {
      const { kind, plan } = this.store.activeSession()!;
      if (plan!.breakStartedAt !== null) {
        this.announcedBreak = plan!.breakStartedAt;
        ended = 'break';
      } else if (kind === 'pomodoro') {
        this.store.startBreak(at);
        ended = 'focus';
      } else {
        this.store.pauseSession(at);
        ended = 'countdown';
      }
    }
    if (ended) this.onEnd(ended);
    return ended !== null;
  }

  private requireDecisions(): void {
    if (this.needsRecovery) throw new Error('Choose what to do with the interrupted session first.');
    if (this.gap) throw new Error('Choose what to do with the time your PC was asleep first.');
  }
}
