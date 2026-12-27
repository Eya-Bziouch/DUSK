import { contextBridge, ipcRenderer } from 'electron';
import { API_METHODS, type Bridge } from '../shared/api';
import type { NoteInput, SpotifyState, TimerEnd, TimerState } from '../shared/types';

type Reply = { ok: true; value: unknown } | { ok: false; message: string };

const methods = Object.fromEntries(
  API_METHODS.map((name) => [
    name,
    async (...args: unknown[]) => {
      const reply = (await ipcRenderer.invoke('api', name, args)) as Reply;
      if (!reply.ok) throw new Error(reply.message);
      return reply.value;
    },
  ]),
);

function subscribe<T>(channel: string, listener: (value: T) => void): () => void {
  const handler = (_event: unknown, value: T) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => void ipcRenderer.off(channel, handler);
}

const bridge = {
  ...methods,
  saveNoteNow: (input: NoteInput) => void ipcRenderer.sendSync('save-note-now', input),
  saveScratchpadNow: (content: string) => void ipcRenderer.sendSync('save-scratchpad-now', content),
  onStopRequest: (listener: () => void) => subscribe('stop-request', listener),
  onTimerEnd: (listener: (end: TimerEnd) => void) => subscribe('timer-end', listener),
  onTimerChange: (listener: (state: TimerState) => void) => subscribe('timer', listener),
  onSpotifyChange: (listener: (state: SpotifyState) => void) => subscribe('spotify', listener),
} as unknown as Bridge;

contextBridge.exposeInMainWorld('dusk', bridge);
