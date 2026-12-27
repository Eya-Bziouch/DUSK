import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { SpotifyCommand, SpotifyState } from '../shared/types';

type Message =
  /** `cover` is only sent when it changes, because it is large. */
  | ({ type: 'track'; cover?: string | null } & Omit<Extract<SpotifyState, { status: 'track' }>, 'status' | 'cover'>)
  | { type: 'closed' }
  | { type: 'result'; command: string; ok: boolean }
  | { type: 'warning' | 'error'; message: string };

const RESTART_MS = [1_000, 5_000, 30_000];

/** Talks to the helper that reads the Spotify desktop app through Windows' media controls. */
export class Spotify {
  state: SpotifyState = { status: 'closed' };
  private child: ChildProcessWithoutNullStreams | null = null;
  private failures = 0;
  private stopped = false;
  private readonly helperPath: string;
  private readonly onChange: (state: SpotifyState) => void;

  constructor(helperPath: string, onChange: (state: SpotifyState) => void) {
    this.helperPath = helperPath;
    this.onChange = onChange;
    this.start();
  }

  send(command: SpotifyCommand): void {
    this.child?.stdin.write(`${command}\n`);
  }

  close(): void {
    this.stopped = true;
    this.child?.stdin.end('quit\n');
  }

  private start(): void {
    const child = spawn(this.helperPath, [], { windowsHide: true });
    this.child = child;
    child.stdin.on('error', () => undefined);
    child.on('error', () => this.lost(child));
    child.on('exit', () => this.lost(child));
    createInterface({ input: child.stdout }).on('line', (line) => this.receive(JSON.parse(line) as Message));
  }

  private receive(message: Message): void {
    if (message.type === 'track') {
      this.failures = 0;
      const { type: status, cover, ...track } = message;
      const known = this.state.status === 'track' ? this.state.cover : null;
      this.change({ status, ...track, cover: cover === undefined ? known : cover });
    } else if (message.type === 'closed') {
      this.failures = 0;
      this.change({ status: 'closed' });
    }
  }

  private lost(child: ChildProcessWithoutNullStreams): void {
    if (this.child !== child) return;
    this.child = null;
    if (this.stopped) return;
    const delay = RESTART_MS[this.failures++];
    if (delay === undefined) this.change({ status: 'unavailable' });
    else setTimeout(() => !this.stopped && this.start(), delay);
  }

  private change(state: SpotifyState): void {
    this.state = state;
    this.onChange(state);
  }
}
