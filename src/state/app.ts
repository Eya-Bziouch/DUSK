import { create } from 'zustand';
import { useSound } from '../sound/store';
import { addDays, dayKey, dayStart, monthDays } from '../../shared/time';
import { phaseOf } from '../../shared/timer';
import type {
  ExportScope,
  NoteSummary,
  Session,
  StartOptions,
  Subject,
  SubjectInput,
  Task,
  TaskInput,
  TaskStatus,
  TimerState,
} from '../../shared/types';

export type Page = 'study' | 'tasks' | 'notes' | 'analytics' | 'habits' | 'settings' | 'penguin';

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
  tasks: Task[];
  /** The month on the calendar, as YYYY-MM. */
  month: string;
  /** The day chosen on the calendar, or null to follow today. */
  selectedDay: string | null;
  /** Finished sessions of the weeks the calendar shows. */
  monthSessions: Session[];
  todaySessions: Session[];
  /** The task chosen for the next session. */
  nextTask: Task | null;
  lastSubjectId: number | null;
  notes: NoteSummary[];
  /** What the Notes page shows on the right. */
  notesView: 'note' | 'unclear';
  openNoteId: number | null;
  /** The finished session whose note is open. */
  noteFor: Session | null;
  /** The session that just ended, while the penguin holds out its notebook. */
  finished: Session | null;
  /** Only the digits, the penguin and Stop are shown. It ends with the session. */
  focusView: boolean;
  /** A very short session waiting for "Keep or discard?". */
  shortSession: Session | null;
  toast: Toast | null;
  /** The window that searches everything is open. */
  searching: boolean;
  /** A task opened from the search. */
  editingTask: Task | null;

  setSearching(searching: boolean): void;
  editTask(task: Task | null): void;
  load(): Promise<void>;
  refresh(): Promise<void>;
  showMonth(month: string): Promise<void>;
  selectDay(day: string | null): Promise<void>;
  setPage(page: Page): void;
  setFocusView(on: boolean): void;
  setTimer(timer: TimerState): void;
  start(subjectId: number, topic: string, options: StartOptions): Promise<boolean>;
  togglePause(): Promise<void>;
  extendTimer(minutes: number): Promise<void>;
  stop(): Promise<void>;
  acceptRecovery(): Promise<void>;
  resolveGap(keep: boolean): Promise<void>;
  keepShortSession(keep: boolean): Promise<void>;
  chooseTask(task: Task | null): void;
  /** Creates a task, or changes the one with this id. */
  saveTask(id: number | null, input: TaskInput): Promise<boolean>;
  moveTask(task: Task, status: TaskStatus, index?: number): Promise<void>;
  completeTask(task: Task): Promise<void>;
  deleteTask(task: Task): Promise<void>;

  dismissFinished(): void;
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

/** The penguin holds out the notebook. Without it, the note opens straight away. */
const ended = (session: Session): Partial<AppState> =>
  useSound.getState().settings.companionLevel === 'off' ? { noteFor: session, page: 'study' } : { finished: session, page: 'study' };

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
    tasks: [],
    month: dayKey(Date.now()).slice(0, 7),
    selectedDay: null,
    monthSessions: [],
    todaySessions: [],
    nextTask: null,
    lastSubjectId: null,
    notes: [],
    notesView: 'note',
    openNoteId: null,
    noteFor: null,
    finished: null,
    focusView: false,
    shortSession: null,
    toast: null,
    searching: false,
    editingTask: null,

    setSearching: (searching) => set({ searching }),
    editTask: (editingTask) => set({ editingTask }),
    load: async () => {
      await guard(async () => {
        const timer = await window.dusk.getTimer();
        await get().refresh();
        set({ timer, ready: true });
      });
    },
    refresh: async () => {
      const { month } = get();
      const today = dayKey(Date.now());
      const [subjects, monthSessions, todaySessions, lastSubjectId, notes, tasks] = await Promise.all([
        window.dusk.listSubjects(),
        sessionsOf(monthDays(month)),
        sessionsOf([today]),
        window.dusk.getLastSubjectId(),
        window.dusk.listNotes(),
        window.dusk.listTasks(),
      ]);
      set({ notes, subjects, todaySessions, lastSubjectId, tasks });
      // The calendar may have moved on while this was loading.
      if (get().month === month) set({ monthSessions });
    },
    showMonth: async (month) => {
      set({ month });
      await guard(async () => {
        const monthSessions = await sessionsOf(monthDays(month));
        if (get().month === month) set({ monthSessions });
      });
    },
    selectDay: async (day) => {
      set({ selectedDay: day });
      const month = (day ?? dayKey(Date.now())).slice(0, 7);
      if (month !== get().month) await get().showMonth(month);
    },
    setPage: (page) => set({ page, focusView: false }),
    setFocusView: (on) => set({ focusView: on && get().timer.active !== null }),
    setTimer: (timer) => set({ timer }),

    start: (subjectId, topic, options) =>
      guard(async () => {
        set({ timer: await window.dusk.startSession(subjectId, topic, options), nextTask: null });
        // Starting can move a task to Doing.
        await get().refresh();
      }),
    togglePause: async () => {
      const { active } = get().timer;
      // At the end of a countdown there is nothing left to pause.
      if (!active || phaseOf(active, Date.now()).name === 'timeUp') return;
      const running = active.status === 'running';
      await guard(async () => set({ timer: await (running ? window.dusk.pauseSession() : window.dusk.resumeSession()) }));
    },
    extendTimer: async (minutes) => {
      await guard(async () => set({ timer: await window.dusk.extendTimer(minutes) }));
    },
    stop: async () => {
      await guard(async () => {
        const session = await window.dusk.stopSession();
        const ms = session.segments.reduce((sum, s) => sum + (s.end ?? s.start) - s.start, 0);
        set({ timer: await window.dusk.getTimer(), focusView: false, ...(ms < 60_000 ? { shortSession: session } : ended(session)) });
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
      if (keep) set(ended(session));
      else await get().deleteSession(session);
    },

    chooseTask: (task) => {
      if (task && get().timer.active) return get().notify('Stop the current session first.', { error: true });
      set({ nextTask: task, finished: null, page: 'study' });
    },
    saveTask: (id, input) =>
      guard(async () => {
        await (id === null ? window.dusk.createTask(input) : window.dusk.updateTask(id, input));
        set({ tasks: await window.dusk.listTasks() });
      }),
    moveTask: async (task, status, index) => {
      await guard(async () => {
        await window.dusk.moveTask(task.id, status, index);
        set({ tasks: await window.dusk.listTasks() });
      });
    },
    completeTask: async (task) => {
      await get().moveTask(task, 'done');
      get().notify(`“${task.title}” is done`, { undo: () => get().moveTask(task, task.status) });
    },
    deleteTask: async (task) => {
      await guard(async () => {
        await window.dusk.deleteTask(task.id);
        set({ tasks: await window.dusk.listTasks(), nextTask: get().nextTask?.id === task.id ? null : get().nextTask });
        get().notify('Task deleted', {
          undo: async () => {
            await window.dusk.restoreTask(task.id);
            set({ tasks: await window.dusk.listTasks() });
          },
        });
      });
    },

    dismissFinished: () => set({ finished: null }),
    openNote: (session) => set({ noteFor: session, finished: null }),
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

const sessionsOf = (days: string[]) =>
  window.dusk.listSessions(dayStart(days[0]!), dayStart(addDays(days.at(-1)!, 1)));

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
