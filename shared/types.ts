export interface Subject {
  id: number;
  name: string;
  color: string;
  weeklyGoalMinutes: number | null;
  archived: boolean;
}

export interface Topic {
  id: number;
  subjectId: number;
  name: string;
}

/** A stretch of uninterrupted study. `end` is null while the timer is running. Times are epoch ms. */
export interface Segment {
  start: number;
  end: number | null;
}

export type SessionStatus = 'running' | 'paused' | 'finished';

export interface Session {
  id: number;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number;
  topicName: string;
  status: SessionStatus;
  startedAt: number;
  endedAt: number | null;
  segments: Segment[];
  noteId: number | null;
}

export interface NoteSummary {
  id: number;
  sessionId: number | null;
  subjectId: number;
  subjectName: string;
  subjectColor: string;
  topicId: number;
  topicName: string;
  /** When the session started, or when a note without a session was created. */
  date: number;
  durationMs: number | null;
  preview: string;
  pinned: boolean;
  tags: string[];
}

export interface Note extends NoteSummary {
  /** TipTap document, serialised as JSON. */
  content: string;
}

export interface SearchHit {
  noteId: number;
  /** Matched words sit between SEARCH_MARK.start and SEARCH_MARK.end. */
  snippet: string;
}

export const SEARCH_MARK = { start: '\u0001', end: '\u0002' } as const;

export interface UnclearItem {
  noteId: number;
  path: number[];
  text: string;
  resolved: boolean;
}

export type ExportScope = { kind: 'all' } | { kind: 'subject' | 'note'; id: number };

export interface Gap {
  from: number;
  to: number;
}

export interface TimerState {
  active: Session | null;
  /** The active session was left open by a crash or by closing the app. */
  needsRecovery: boolean;
  /** Time during which the PC slept, waiting for a keep/remove decision. */
  gap: Gap | null;
}

export interface SubjectInput {
  name: string;
  color: string;
  weeklyGoalMinutes: number | null;
  archived: boolean;
}

/** Autosave of an existing note, or the first save of a session's note. */
export type NoteInput = { content: string } & ({ noteId: number } | { sessionId: number });

export interface SessionPage {
  sessions: Session[];
  hasMore: boolean;
}
