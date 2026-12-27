import { contextBridge, ipcRenderer } from 'electron';
import { API_METHODS, type Bridge } from '../shared/api';
import type { NoteInput, TimerState } from '../shared/types';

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

const bridge = {
  ...methods,
  saveNoteNow: (input: NoteInput) => void ipcRenderer.sendSync('save-note-now', input),
  onTimerChange: (listener: (state: TimerState) => void) => {
    const handler = (_event: unknown, state: TimerState) => listener(state);
    ipcRenderer.on('timer', handler);
    return () => ipcRenderer.off('timer', handler);
  },
} as unknown as Bridge;

contextBridge.exposeInMainWorld('dusk', bridge);
