import type { Note, NoteInput, Session, SessionPage, Subject, SubjectInput, TimerState, Topic } from './types';

/** Every call the interface can make to the main process. */
export interface Api {
  getTimer(): TimerState;
  startSession(subjectId: number, topic: string): TimerState;
  pauseSession(): TimerState;
  resumeSession(): TimerState;
  stopSession(): Session;
  acceptRecovery(): TimerState;
  resolveGap(keep: boolean): TimerState;

  listSubjects(): Subject[];
  createSubject(input: SubjectInput): Subject;
  updateSubject(id: number, input: SubjectInput): Subject;
  listTopics(subjectId: number): Topic[];
  getLastSubjectId(): number | null;

  listSessions(limit: number): SessionPage;
  deleteSession(id: number): void;
  restoreSession(id: number): void;

  getNoteForSession(sessionId: number): Note | null;
  saveNote(input: NoteInput): Note;
  deleteNote(id: number): void;
  restoreNote(id: number): void;
}

export type ApiMethod = keyof Api;

export const API_METHODS: readonly ApiMethod[] = [
  'getTimer',
  'startSession',
  'pauseSession',
  'resumeSession',
  'stopSession',
  'acceptRecovery',
  'resolveGap',
  'listSubjects',
  'createSubject',
  'updateSubject',
  'listTopics',
  'getLastSubjectId',
  'listSessions',
  'deleteSession',
  'restoreSession',
  'getNoteForSession',
  'saveNote',
  'deleteNote',
  'restoreNote',
];

/** What the preload script exposes as `window.dusk`. */
export type Bridge = {
  [K in ApiMethod]: (...args: Parameters<Api[K]>) => Promise<ReturnType<Api[K]>>;
} & {
  /** Blocks until the note is on disk. Only for the moment the window is closing. */
  saveNoteNow(input: NoteInput): void;
  onTimerChange(listener: (state: TimerState) => void): () => void;
};
