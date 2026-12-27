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

export interface Note {
  id: number;
  sessionId: number | null;
  subjectId: number;
  topicId: number;
  /** TipTap document, serialised as JSON. */
  content: string;
  createdAt: number;
  updatedAt: number;
}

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

export interface NoteInput {
  sessionId: number;
  content: string;
  text: string;
}

export interface SessionPage {
  sessions: Session[];
  hasMore: boolean;
}
