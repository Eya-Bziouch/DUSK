import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';

export type SpotifyMessage =
  | { type: 'closed' }
  | {
      type: 'track';
      title: string;
      artist: string;
      album: string;
      cover: string | null;
      playing: boolean;
      canNext: boolean;
      canPrevious: boolean;
      positionMs: number;
      durationMs: number;
      updatedAt: number;
    }
  | { type: 'result'; command: string; ok: boolean }
  | { type: 'warning' | 'error'; message: string };

/** Talks to the helper that reads the Spotify desktop app through Windows' media controls. */
export class Spotify {
  private readonly child: ChildProcessWithoutNullStreams;

  constructor(helperPath: string, onMessage: (message: SpotifyMessage) => void) {
    this.child = spawn(helperPath, [], { windowsHide: true });
    this.child.on('error', (e) => onMessage({ type: 'error', message: e.message }));
    this.child.stdin.on('error', () => undefined);
    createInterface({ input: this.child.stdout }).on('line', (line) => onMessage(JSON.parse(line) as SpotifyMessage));
  }

  send(command: 'playpause' | 'next' | 'previous'): void {
    this.child.stdin.write(`${command}\n`);
  }

  close(): void {
    this.child.stdin.end('quit\n');
  }
}
