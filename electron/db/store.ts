import type { DatabaseSync } from 'node:sqlite';
import { cutGap } from '../../shared/time';
import type { Gap, Note, NoteInput, Segment, Session, SessionPage, Subject, SubjectInput, Topic } from '../../shared/types';
import { transaction } from './migrations';

type Row = Record<string, unknown>;

const SESSION_COLUMNS = `
  s.id, s.subject_id, s.topic_id, s.status, s.started_at, s.ended_at, s.last_seen_at,
  sub.name AS subject_name, sub.color AS subject_color, t.name AS topic_name, n.id AS note_id
  FROM sessions s
  JOIN subjects sub ON sub.id = s.subject_id
  JOIN topics t ON t.id = s.topic_id
  LEFT JOIN notes n ON n.session_id = s.id AND n.deleted_at IS NULL`;

/** All reads and writes of the database. Every method leaves the data consistent. */
export class Store {
  private readonly db: DatabaseSync;
  private readonly now: () => number;

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.db = db;
    this.now = now;
  }

  // Subjects and topics

  listSubjects(): Subject[] {
    return this.db.prepare('SELECT * FROM subjects ORDER BY archived, name').all().map(toSubject);
  }

  createSubject(input: SubjectInput): Subject {
    const v = this.checkSubject(input);
    const { lastInsertRowid } = this.db
      .prepare('INSERT INTO subjects (name, color, weekly_goal_minutes, archived, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(v.name, v.color, v.weeklyGoalMinutes, Number(v.archived), this.now());
    return this.subject(Number(lastInsertRowid));
  }

  updateSubject(id: number, input: SubjectInput): Subject {
    const v = this.checkSubject(input, id);
    this.db
      .prepare('UPDATE subjects SET name = ?, color = ?, weekly_goal_minutes = ?, archived = ? WHERE id = ?')
      .run(v.name, v.color, v.weeklyGoalMinutes, Number(v.archived), id);
    return this.subject(id);
  }

  listTopics(subjectId: number): Topic[] {
    return this.db
      .prepare('SELECT id, subject_id, name FROM topics WHERE subject_id = ? ORDER BY last_used_at DESC, id DESC')
      .all(subjectId)
      .map((r) => ({ id: Number(r.id), subjectId: Number(r.subject_id), name: String(r.name) }));
  }

  /** The subject of the most recent session, unless it has been archived. */
  getLastSubjectId(): number | null {
    const row = this.db
      .prepare(
        `SELECT s.subject_id AS id FROM sessions s JOIN subjects sub ON sub.id = s.subject_id
         WHERE sub.archived = 0 AND s.deleted_at IS NULL ORDER BY s.started_at DESC, s.id DESC LIMIT 1`,
      )
      .get();
    return row ? Number(row.id) : null;
  }

  // The active session

  activeSession(): Session | null {
    const row = this.db.prepare(`SELECT ${SESSION_COLUMNS} WHERE s.status <> 'finished'`).get();
    return row ? this.toSession(row) : null;
  }

  startSession(subjectId: number, topicName: string): Session {
    const name = topicName.trim();
    if (!name) throw new Error('Type a topic first.');
    if (this.activeSession()) throw new Error('A session is already running.');
    if (this.subject(subjectId).archived) throw new Error('This subject is archived.');
    const now = this.now();
    return transaction(this.db, () => {
      const topic = this.db
        .prepare(
          `INSERT INTO topics (subject_id, name, created_at, last_used_at) VALUES (?, ?, ?, ?)
           ON CONFLICT (subject_id, name) DO UPDATE SET last_used_at = excluded.last_used_at RETURNING id`,
        )
        .get(subjectId, name, now, now)!;
      const { lastInsertRowid } = this.db
        .prepare(
          `INSERT INTO sessions (subject_id, topic_id, status, started_at, last_seen_at) VALUES (?, ?, 'running', ?, ?)`,
        )
        .run(subjectId, Number(topic.id), now, now);
      this.db.prepare('INSERT INTO segments (session_id, start_at) VALUES (?, ?)').run(lastInsertRowid, now);
      return this.session(Number(lastInsertRowid));
    });
  }

  pauseSession(at: number = this.now()): Session {
    const session = this.requireActive();
    if (session.status === 'paused') return session;
    transaction(this.db, () => {
      this.closeSegment(session.id, at);
      this.db.prepare(`UPDATE sessions SET status = 'paused', last_seen_at = ? WHERE id = ?`).run(at, session.id);
    });
    return this.session(session.id);
  }

  resumeSession(): Session {
    const session = this.requireActive();
    if (session.status === 'running') return session;
    const now = this.now();
    transaction(this.db, () => {
      this.db.prepare('INSERT INTO segments (session_id, start_at) VALUES (?, ?)').run(session.id, now);
      this.db.prepare(`UPDATE sessions SET status = 'running', last_seen_at = ? WHERE id = ?`).run(now, session.id);
    });
    return this.session(session.id);
  }

  stopSession(): Session {
    const session = this.requireActive();
    const now = this.now();
    transaction(this.db, () => {
      this.closeSegment(session.id, now);
      const last = this.db.prepare('SELECT MAX(end_at) AS t FROM segments WHERE session_id = ?').get(session.id);
      this.db
        .prepare(`UPDATE sessions SET status = 'finished', ended_at = ?, last_seen_at = ? WHERE id = ?`)
        .run(Number(last?.t ?? now), now, session.id);
    });
    return this.session(session.id);
  }

  /** Records that the app was alive, so a crash loses at most a few seconds. */
  heartbeat(): void {
    this.db.prepare(`UPDATE sessions SET last_seen_at = ? WHERE status = 'running'`).run(this.now());
  }

  /** Called at launch. A session still marked running was interrupted: end it at the last sign of life. */
  recoverInterrupted(): Session | null {
    const session = this.activeSession();
    if (!session || session.status === 'paused') return session;
    const row = this.db.prepare('SELECT last_seen_at FROM sessions WHERE id = ?').get(session.id)!;
    return this.pauseSession(Number(row.last_seen_at));
  }

  removeGap(gap: Gap): Session {
    const session = this.requireActive();
    transaction(this.db, () => {
      this.db.prepare('DELETE FROM segments WHERE session_id = ?').run(session.id);
      const insert = this.db.prepare('INSERT INTO segments (session_id, start_at, end_at) VALUES (?, ?, ?)');
      for (const s of cutGap(session.segments, gap)) insert.run(session.id, s.start, s.end);
    });
    return this.session(session.id);
  }

  // History

  listSessions(limit: number): SessionPage {
    const rows = this.db
      .prepare(
        `SELECT ${SESSION_COLUMNS} WHERE s.status = 'finished' AND s.deleted_at IS NULL
         ORDER BY s.started_at DESC, s.id DESC LIMIT ?`,
      )
      .all(limit + 1);
    return { sessions: rows.slice(0, limit).map((r) => this.toSession(r)), hasMore: rows.length > limit };
  }

  /** Hides the session and its note together, so undo can bring both back. */
  deleteSession(id: number): void {
    if (this.session(id).status !== 'finished') throw new Error('Stop the session before deleting it.');
    const now = this.now();
    transaction(this.db, () => {
      this.db.prepare('UPDATE sessions SET deleted_at = ? WHERE id = ?').run(now, id);
      this.db.prepare('UPDATE notes SET deleted_at = ? WHERE session_id = ? AND deleted_at IS NULL').run(now, id);
    });
  }

  restoreSession(id: number): void {
    transaction(this.db, () => {
      this.db
        .prepare(
          `UPDATE notes SET deleted_at = NULL WHERE session_id = ?
           AND deleted_at = (SELECT deleted_at FROM sessions WHERE id = ?)`,
        )
        .run(id, id);
      this.db.prepare('UPDATE sessions SET deleted_at = NULL WHERE id = ?').run(id);
    });
  }

  // Notes

  getNoteForSession(sessionId: number): Note | null {
    const row = this.db.prepare('SELECT * FROM notes WHERE session_id = ? AND deleted_at IS NULL').get(sessionId);
    return row ? toNote(row) : null;
  }

  saveNote(input: NoteInput): Note {
    const session = this.session(input.sessionId);
    const now = this.now();
    this.db
      .prepare(
        `INSERT INTO notes (session_id, subject_id, topic_id, content, text, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (session_id) WHERE deleted_at IS NULL AND session_id IS NOT NULL
         DO UPDATE SET content = excluded.content, text = excluded.text, updated_at = excluded.updated_at`,
      )
      .run(session.id, session.subjectId, session.topicId, input.content, input.text, now, now);
    return this.getNoteForSession(session.id)!;
  }

  deleteNote(id: number): void {
    this.db.prepare('UPDATE notes SET deleted_at = ? WHERE id = ?').run(this.now(), id);
  }

  restoreNote(id: number): void {
    this.db.prepare('UPDATE notes SET deleted_at = NULL WHERE id = ?').run(id);
  }

  // Helpers

  private subject(id: number): Subject {
    const row = this.db.prepare('SELECT * FROM subjects WHERE id = ?').get(id);
    if (!row) throw new Error('This subject no longer exists.');
    return toSubject(row);
  }

  private checkSubject(input: SubjectInput, id = -1): SubjectInput {
    const name = input.name.trim();
    if (!name) throw new Error('Give the subject a name.');
    if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new Error('Choose a colour.');
    const goal = input.weeklyGoalMinutes;
    if (goal !== null && !(Number.isInteger(goal) && goal > 0 && goal <= 7 * 24 * 60)) {
      throw new Error('The weekly goal must be between 1 minute and 168 hours.');
    }
    if (this.db.prepare('SELECT 1 FROM subjects WHERE name = ? AND id <> ?').get(name, id)) {
      throw new Error(`You already have a subject called “${name}”.`);
    }
    return { ...input, name };
  }

  private requireActive(): Session {
    const session = this.activeSession();
    if (!session) throw new Error('No session is running.');
    return session;
  }

  private closeSegment(sessionId: number, at: number): void {
    this.db
      .prepare('UPDATE segments SET end_at = MAX(start_at, ?) WHERE session_id = ? AND end_at IS NULL')
      .run(at, sessionId);
  }

  private session(id: number): Session {
    const row = this.db.prepare(`SELECT ${SESSION_COLUMNS} WHERE s.id = ?`).get(id);
    if (!row) throw new Error('This session no longer exists.');
    return this.toSession(row);
  }

  private toSession(r: Row): Session {
    const segments: Segment[] = this.db
      .prepare('SELECT start_at, end_at FROM segments WHERE session_id = ? ORDER BY start_at, id')
      .all(Number(r.id))
      .map((s) => ({ start: Number(s.start_at), end: s.end_at === null ? null : Number(s.end_at) }));
    return {
      id: Number(r.id),
      subjectId: Number(r.subject_id),
      subjectName: String(r.subject_name),
      subjectColor: String(r.subject_color),
      topicId: Number(r.topic_id),
      topicName: String(r.topic_name),
      status: r.status as Session['status'],
      startedAt: Number(r.started_at),
      endedAt: r.ended_at === null ? null : Number(r.ended_at),
      segments,
      noteId: r.note_id === null ? null : Number(r.note_id),
    };
  }
}

function toSubject(r: Row): Subject {
  return {
    id: Number(r.id),
    name: String(r.name),
    color: String(r.color),
    weeklyGoalMinutes: r.weekly_goal_minutes === null ? null : Number(r.weekly_goal_minutes),
    archived: r.archived === 1,
  };
}

function toNote(r: Row): Note {
  return {
    id: Number(r.id),
    sessionId: r.session_id === null ? null : Number(r.session_id),
    subjectId: Number(r.subject_id),
    topicId: Number(r.topic_id),
    content: String(r.content),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}
