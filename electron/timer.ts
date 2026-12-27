import type { Gap, Session, TimerState } from '../shared/types';
import type { Store } from './db/store';

export const TICK_MS = 5_000;
/** A pause between ticks longer than this means the PC slept. */
export const SLEEP_MS = 60_000;

/** Owns the running session. The interface only displays what this says. */
export class Timer {
  private readonly store: Store;
  private readonly now: () => number;
  private needsRecovery: boolean;
  private gap: Gap | null = null;
  private lastTick: number;

  constructor(store: Store, now: () => number = Date.now) {
    this.store = store;
    this.now = now;
    this.needsRecovery = store.recoverInterrupted() !== null;
    this.lastTick = now();
  }

  state(): TimerState {
    return { active: this.store.activeSession(), needsRecovery: this.needsRecovery, gap: this.gap };
  }

  /** Call every few seconds, on suspend and on resume. Returns true when a sleep was detected. */
  tick(): boolean {
    const now = this.now();
    const from = this.lastTick;
    this.lastTick = now;
    if (this.store.activeSession()?.status !== 'running') return false;
    if (now - from > SLEEP_MS) {
      // Sleeping again before answering extends the same question.
      this.gap = { from: this.gap?.from ?? from, to: now };
      return true;
    }
    // While the question is open, a crash must recover to the moment before the sleep.
    if (!this.gap) this.store.heartbeat();
    return false;
  }

  start(subjectId: number, topic: string): TimerState {
    this.store.startSession(subjectId, topic);
    this.lastTick = this.now();
    return this.state();
  }

  pause(): TimerState {
    this.requireDecisions();
    this.store.pauseSession();
    return this.state();
  }

  resume(): TimerState {
    this.requireDecisions();
    this.store.resumeSession();
    this.lastTick = this.now();
    return this.state();
  }

  stop(): Session {
    if (this.gap) this.requireDecisions();
    const session = this.store.stopSession();
    this.needsRecovery = false;
    return session;
  }

  /** Continues an interrupted session. The time the app was closed is not counted. */
  acceptRecovery(): TimerState {
    this.needsRecovery = false;
    return this.resume();
  }

  resolveGap(keep: boolean): TimerState {
    if (this.gap && !keep) this.store.removeGap(this.gap);
    this.gap = null;
    this.store.heartbeat();
    return this.state();
  }

  private requireDecisions(): void {
    if (this.needsRecovery) throw new Error('Choose what to do with the interrupted session first.');
    if (this.gap) throw new Error('Choose what to do with the time your PC was asleep first.');
  }
}
