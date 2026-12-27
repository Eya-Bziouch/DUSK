import type {
  ExportScope,
  Note,
  NoteInput,
  NoteSummary,
  SearchHit,
  Session,
  SessionPage,
  Subject,
  SubjectInput,
  TimerState,
  Topic,
  UnclearItem,
} from './types';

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

  listNotes(): NoteSummary[];
  getNote(id: number): Note;
  getNoteForSession(sessionId: number): Note | null;
  createNote(subjectId: number, topic: string): Note;
  saveNote(input: NoteInput): Note;
  deleteNote(id: number): void;
  restoreNote(id: number): void;
  setPinned(id: number, pinned: boolean): void;
  setTags(id: number, tags: string[]): string[];
  searchNotes(query: string): SearchHit[];
  listUnclear(): UnclearItem[];
  resolveUnclear(item: UnclearItem, resolved: boolean): void;
  /** Stores a pasted image and returns its address. */
  saveImage(mime: string, data: Uint8Array): string;
  /** Asks for a folder. Returns the number of notes written, or null when cancelled. */
  exportNotes(scope: ExportScope): Promise<number | null>;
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
  'listNotes',
  'getNote',
  'getNoteForSession',
  'createNote',
  'saveNote',
  'deleteNote',
  'restoreNote',
  'setPinned',
  'setTags',
  'searchNotes',
  'listUnclear',
  'resolveUnclear',
  'saveImage',
  'exportNotes',
];

/** What the preload script exposes as `window.dusk`. */
export type Bridge = {
  [K in ApiMethod]: (...args: Parameters<Api[K]>) => Promise<Awaited<ReturnType<Api[K]>>>;
} & {
  /** Blocks until the note is on disk. Only for the moment the window is closing. */
  saveNoteNow(input: NoteInput): void;
  onTimerChange(listener: (state: TimerState) => void): () => void;
};
