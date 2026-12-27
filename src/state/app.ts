import { create } from 'zustand';
import type { ExportScope, NoteSummary, Session, Subject, SubjectInput, TimerState } from '../../shared/types';

export type Page = 'study' | 'notes' | 'settings';

const PAGE_SIZE = 50;

interface Toast {
  id: number;
  message: string;
  error?: boolean;
  undo?: () => Promise<void>;
}

interface AppState {
  ready: boolean;
  page: Page;
  timer: TimerState;
  subjects: Subject[];
  sessions: Session[];
  hasMore: boolean;
  limit: number;
  lastSubjectId: number | null;
  notes: NoteSummary[];
  /** What the Notes page shows on the right. */
  notesView: 'note' | 'unclear';
  openNoteId: number | null;
  /** The finished session whose note is open. */
  noteFor: Session | null;
  /** A very short session waiting for "Keep or discard?". */
  shortSession: Session | null;
  toast: Toast | null;

  load(): Promise<void>;
  refresh(): Promise<void>;
  showOlder(): Promise<void>;
  setPage(page: Page): void;
  setTimer(timer: TimerState): void;
  start(subjectId: number, topic: string): Promise<boolean>;
  togglePause(): Promise<void>;
  stop(): Promise<void>;
  acceptRecovery(): Promise<void>;
  resolveGap(keep: boolean): Promise<void>;
  keepShortSession(keep: boolean): Promise<void>;
  openNote(session: Session): void;
  closeNote(): Promise<void>;
  deleteSession(session: Session): Promise<void>;
  deleteNote(noteId: number): Promise<void>;
  refreshNotes(): Promise<void>;
  openNoteById(id: number | null): void;
  showUnclear(): void;
  createNote(subjectId: number, topic: string): Promise<boolean>;
  setPinned(id: number, pinned: boolean): Promise<void>;
  setTags(id: number, tags: string[]): Promise<void>;
  exportNotes(scope: ExportScope): Promise<void>;
  saveSubject(id: number | null, input: SubjectInput): Promise<Subject>;
  notify(message: string, options?: Pick<Toast, 'error' | 'undo'>): void;
  dismissToast(): void;
}

let toastId = 0;

export const useApp = create<AppState>((set, get) => {
  /** Runs an action and shows its error instead of failing silently. */
  const guard = async (work: () => Promise<void>): Promise<boolean> => {
    try {
      await work();
      return true;
    } catch (error) {
      get().notify(messageOf(error), { error: true });
      return false;
    }
  };

  return {
    ready: false,
    page: 'study',
    timer: { active: null, needsRecovery: false, gap: null },
    subjects: [],
    sessions: [],
    hasMore: false,
    limit: PAGE_SIZE,
    lastSubjectId: null,
    notes: [],
    notesView: 'note',
    openNoteId: null,
    noteFor: null,
    shortSession: null,
    toast: null,

    load: async () => {
      await guard(async () => {
        const timer = await window.dusk.getTimer();
        await get().refresh();
        set({ timer, ready: true });
      });
    },
    refresh: async () => {
      const [subjects, page, lastSubjectId, notes] = await Promise.all([
        window.dusk.listSubjects(),
        window.dusk.listSessions(get().limit),
        window.dusk.getLastSubjectId(),
        window.dusk.listNotes(),
      ]);
      set({ notes, subjects, sessions: page.sessions, hasMore: page.hasMore, lastSubjectId });
    },
    showOlder: async () => {
      set({ limit: get().limit + PAGE_SIZE });
      await guard(get().refresh);
    },
    setPage: (page) => set({ page }),
    setTimer: (timer) => set({ timer }),

    start: (subjectId, topic) =>
      guard(async () => set({ timer: await window.dusk.startSession(subjectId, topic), page: 'study' })),
    togglePause: async () => {
      const running = get().timer.active?.status === 'running';
      await guard(async () => set({ timer: await (running ? window.dusk.pauseSession() : window.dusk.resumeSession()) }));
    },
    stop: async () => {
      await guard(async () => {
        const session = await window.dusk.stopSession();
        const ms = session.segments.reduce((sum, s) => sum + (s.end ?? s.start) - s.start, 0);
        set({ timer: await window.dusk.getTimer(), ...(ms < 60_000 ? { shortSession: session } : { noteFor: session }) });
        await get().refresh();
      });
    },
    acceptRecovery: async () => {
      await guard(async () => set({ timer: await window.dusk.acceptRecovery() }));
    },
    resolveGap: async (keep) => {
      await guard(async () => set({ timer: await window.dusk.resolveGap(keep) }));
    },
    keepShortSession: async (keep) => {
      const session = get().shortSession;
      if (!session) return;
      set({ shortSession: null });
      if (keep) set({ noteFor: session });
      else await get().deleteSession(session);
    },

    openNote: (session) => set({ noteFor: session }),
    closeNote: async () => {
      set({ noteFor: null });
      await guard(get().refresh);
    },
    deleteSession: async (session) => {
      await guard(async () => {
        await window.dusk.deleteSession(session.id);
        await get().refresh();
        get().notify('Session deleted', {
          undo: async () => {
            await window.dusk.restoreSession(session.id);
            await get().refresh();
          },
        });
      });
    },
    deleteNote: async (noteId) => {
      await guard(async () => {
        await window.dusk.deleteNote(noteId);
        if (get().openNoteId === noteId) set({ openNoteId: null });
        await get().closeNote();
        get().notify('Note deleted', {
          undo: async () => {
            await window.dusk.restoreNote(noteId);
            await get().refresh();
          },
        });
      });
    },
    refreshNotes: async () => {
      await guard(async () => set({ notes: await window.dusk.listNotes() }));
    },
    openNoteById: (id) => set({ openNoteId: id, notesView: 'note' }),
    showUnclear: () => set({ notesView: 'unclear' }),
    createNote: (subjectId, topic) =>
      guard(async () => {
        const note = await window.dusk.createNote(subjectId, topic);
        await get().refresh();
        get().openNoteById(note.id);
      }),
    setPinned: async (id, pinned) => {
      await guard(async () => {
        await window.dusk.setPinned(id, pinned);
        await get().refreshNotes();
      });
    },
    setTags: async (id, tags) => {
      await guard(async () => {
        await window.dusk.setTags(id, tags);
        await get().refreshNotes();
      });
    },
    exportNotes: async (scope) => {
      await guard(async () => {
        const count = await window.dusk.exportNotes(scope);
        if (count !== null) get().notify(count === 1 ? '1 note exported' : `${count} notes exported`);
      });
    },
    saveSubject: async (id, input) => {
      const subject = await (id === null ? window.dusk.createSubject(input) : window.dusk.updateSubject(id, input));
      await get().refresh();
      set({ timer: await window.dusk.getTimer() });
      return subject;
    },

    notify: (message, options) => set({ toast: { id: ++toastId, message, ...options } }),
    dismissToast: () => set({ toast: null }),
  };
});

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
