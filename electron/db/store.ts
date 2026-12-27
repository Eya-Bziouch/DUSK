import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { IMAGE_URL, NOTE_TEMPLATE, plainText, previewOf, setResolved, unclearEntries, type DocNode } from '../../shared/note';
import { cutGap } from '../../shared/time';
import type { VideoLink } from '../../shared/links';
import {
  AMBIENT_SOUNDS,
  DEFAULT_SETTINGS,
  SEARCH_MARK,
  type Gap,
  type Mix,
  type Note,
  type NoteInput,
  type NoteSummary,
  type Playlist,
  type Preset,
  type SearchHit,
  type Segment,
  type Session,
  type SessionPage,
  type Settings,
  type Subject,
  type SubjectInput,
  type Topic,
  type UnclearItem,
  type Video,
} from '../../shared/types';
import type { StoredImage } from '../export';
import { transaction } from './migrations';

type Row = Record<string, unknown>;

const SESSION_COLUMNS = `
  s.id, s.subject_id, s.topic_id, s.status, s.started_at, s.ended_at, s.last_seen_at,
  sub.name AS subject_name, sub.color AS subject_color, t.name AS topic_name, n.id AS note_id
  FROM sessions s
  JOIN subjects sub ON sub.id = s.subject_id
  JOIN topics t ON t.id = s.topic_id
  LEFT JOIN notes n ON n.session_id = s.id AND n.deleted_at IS NULL`;

const NOTE_COLUMNS = `
  n.id, n.session_id, n.subject_id, n.topic_id, n.preview, n.pinned, n.created_at,
  sub.name AS subject_name, sub.color AS subject_color, t.name AS topic_name, s.started_at,
  (SELECT SUM(end_at - start_at) FROM segments WHERE session_id = n.session_id) AS duration,
  (SELECT json_group_array(tag) FROM (SELECT tag FROM note_tags WHERE note_id = n.id ORDER BY tag)) AS tags`;

const NOTE_TABLES = `
  FROM notes n
  JOIN subjects sub ON sub.id = n.subject_id
  JOIN topics t ON t.id = n.topic_id
  LEFT JOIN sessions s ON s.id = n.session_id
  WHERE n.deleted_at IS NULL`;

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const RECENT_VIDEOS = 15;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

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
    transaction(this.db, () => {
      this.db
        .prepare('UPDATE subjects SET name = ?, color = ?, weekly_goal_minutes = ?, archived = ? WHERE id = ?')
        .run(v.name, v.color, v.weeklyGoalMinutes, Number(v.archived), id);
      for (const row of this.db.prepare('SELECT id FROM notes WHERE subject_id = ?').all(id)) this.reindex(Number(row.id));
    });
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
    if (this.activeSession()) throw new Error('A session is already running.');
    if (this.subject(subjectId).archived) throw new Error('This subject is archived.');
    const now = this.now();
    return transaction(this.db, () => {
      const topicId = this.useTopic(subjectId, topicName);
      const { lastInsertRowid } = this.db
        .prepare(
          `INSERT INTO sessions (subject_id, topic_id, status, started_at, last_seen_at) VALUES (?, ?, 'running', ?, ?)`,
        )
        .run(subjectId, topicId, now, now);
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

  /** Newest first, without their content. */
  listNotes(): NoteSummary[] {
    return this.db
      .prepare(`SELECT ${NOTE_COLUMNS} ${NOTE_TABLES} ORDER BY COALESCE(s.started_at, n.created_at) DESC, n.id DESC`)
      .all()
      .map(toNoteSummary);
  }

  allNotes(): Note[] {
    return this.db.prepare(`SELECT ${NOTE_COLUMNS}, n.content ${NOTE_TABLES}`).all().map(toNote);
  }

  getNote(id: number): Note {
    const row = this.db.prepare(`SELECT ${NOTE_COLUMNS}, n.content ${NOTE_TABLES} AND n.id = ?`).get(id);
    if (!row) throw new Error('This note no longer exists.');
    return toNote(row);
  }

  getNoteForSession(sessionId: number): Note | null {
    const row = this.db.prepare(`SELECT ${NOTE_COLUMNS}, n.content ${NOTE_TABLES} AND n.session_id = ?`).get(sessionId);
    return row ? toNote(row) : null;
  }

  createNote(subjectId: number, topicName: string): Note {
    this.subject(subjectId);
    return transaction(this.db, () => this.insertNote(null, subjectId, this.useTopic(subjectId, topicName), NOTE_TEMPLATE));
  }

  saveNote(input: NoteInput): Note {
    const doc = JSON.parse(input.content) as DocNode;
    return transaction(this.db, () => {
      if ('noteId' in input) return this.updateNote(input.noteId, doc);
      const existing = this.getNoteForSession(input.sessionId);
      if (existing) return this.updateNote(existing.id, doc);
      const session = this.session(input.sessionId);
      return this.insertNote(session.id, session.subjectId, session.topicId, doc);
    });
  }

  deleteNote(id: number): void {
    this.db.prepare('UPDATE notes SET deleted_at = ? WHERE id = ?').run(this.now(), id);
  }

  restoreNote(id: number): void {
    const newer = this.db
      .prepare(
        `SELECT 1 FROM notes n JOIN notes old ON old.session_id = n.session_id
         WHERE old.id = ? AND n.id <> old.id AND n.deleted_at IS NULL`,
      )
      .get(id);
    if (newer) throw new Error('This session already has a newer note.');
    this.db.prepare('UPDATE notes SET deleted_at = NULL WHERE id = ?').run(id);
  }

  setPinned(id: number, pinned: boolean): void {
    this.db.prepare('UPDATE notes SET pinned = ? WHERE id = ?').run(Number(pinned), id);
  }

  setTags(id: number, tags: string[]): string[] {
    const clean = tags.map((t) => t.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean);
    return transaction(this.db, () => {
      this.db.prepare('DELETE FROM note_tags WHERE note_id = ?').run(id);
      // Reuse the spelling of a tag that already exists elsewhere.
      const insert = this.db.prepare(
        `INSERT OR IGNORE INTO note_tags (note_id, tag)
         VALUES (?, COALESCE((SELECT tag FROM note_tags WHERE tag = ? LIMIT 1), ?))`,
      );
      for (const tag of clean) insert.run(id, tag, tag);
      this.reindex(id);
      return this.getNote(id).tags;
    });
  }

  /** Finds notes containing every word. The last letters of a word may be missing. */
  searchNotes(query: string): SearchHit[] {
    const words = query.match(/[\p{L}\p{N}]+/gu);
    if (!words) return [];
    return this.db
      .prepare(
        `SELECT notes_fts.rowid AS id, snippet(notes_fts, 0, ?, ?, '…', 14) AS snippet
         FROM notes_fts JOIN notes n ON n.id = notes_fts.rowid
         WHERE notes_fts MATCH ? AND n.deleted_at IS NULL
         ORDER BY bm25(notes_fts, 1, 4, 2, 4) LIMIT 100`,
      )
      .all(SEARCH_MARK.start, SEARCH_MARK.end, words.map((w) => `"${w}"*`).join(' '))
      .map((r) => ({ noteId: Number(r.id), snippet: String(r.snippet) }));
  }

  listUnclear(): UnclearItem[] {
    return this.allNotes()
      .sort((a, b) => b.date - a.date)
      .flatMap((n) => unclearEntries(JSON.parse(n.content) as DocNode).map((e) => ({ noteId: n.id, ...e })));
  }

  resolveUnclear(item: UnclearItem, resolved: boolean): void {
    const doc = setResolved(JSON.parse(this.getNote(item.noteId).content) as DocNode, item.path, item.text, resolved);
    if (!doc) throw new Error('This note has changed. Open it to update the item.');
    transaction(this.db, () => this.updateNote(item.noteId, doc));
  }

  saveImage(mime: string, data: Uint8Array): string {
    if (!IMAGE_TYPES.includes(mime)) throw new Error('Only PNG, JPEG, GIF and WebP images can be added.');
    if (data.byteLength > MAX_IMAGE_BYTES) throw new Error('This image is larger than 20 MB.');
    const id = createHash('sha256').update(data).digest('hex');
    this.db.prepare('INSERT OR IGNORE INTO images (id, mime, data) VALUES (?, ?, ?)').run(id, mime, data);
    return IMAGE_URL + id;
  }

  getImage(id: string): StoredImage | null {
    const row = this.db.prepare('SELECT mime, data FROM images WHERE id = ?').get(id);
    return row ? { mime: String(row.mime), data: row.data as Uint8Array } : null;
  }

  // Settings and sound

  getSettings(): Settings {
    const stored = Object.fromEntries(
      this.db.prepare('SELECT key, value FROM settings').all().map((r) => [String(r.key), JSON.parse(String(r.value))]),
    ) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...stored };
  }

  changeSettings(changes: Partial<Settings>): Settings {
    const save = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    );
    transaction(this.db, () => {
      for (const [key, value] of Object.entries(changes)) {
        if (!(key in DEFAULT_SETTINGS)) throw new Error('Unknown setting.');
        save.run(key, JSON.stringify(value));
      }
    });
    return this.getSettings();
  }

  listPlaylists(): Playlist[] {
    return this.db
      .prepare('SELECT id, uri, title FROM playlists ORDER BY title COLLATE NOCASE')
      .all()
      .map((r) => ({ id: Number(r.id), uri: String(r.uri), title: String(r.title) }));
  }

  addPlaylist(uri: string, title: string): Playlist {
    const row = this.db
      .prepare(
        `INSERT INTO playlists (uri, title, created_at) VALUES (?, ?, ?)
         ON CONFLICT (uri) DO UPDATE SET title = excluded.title RETURNING id`,
      )
      .get(uri, title, this.now());
    return { id: Number(row!.id), uri, title };
  }

  removePlaylist(id: number): void {
    this.db.prepare('DELETE FROM playlists WHERE id = ?').run(id);
  }

  listVideos(): Video[] {
    return this.db.prepare('SELECT * FROM videos ORDER BY saved DESC, played_at DESC, id DESC').all().map(toVideo);
  }

  /** Remembers a video as just played. Without a title, the one already known is kept. */
  playVideo(link: VideoLink, title: string | null): Video {
    return transaction(this.db, () => {
      const row = this.db
        .prepare(
          `INSERT INTO videos (video_id, list_id, start, title, played_at) VALUES (?, ?, ?, COALESCE(?, ?), ?)
           ON CONFLICT DO UPDATE SET start = excluded.start, title = COALESCE(?, title), played_at = excluded.played_at
           RETURNING *`,
        )
        .get(link.videoId, link.listId, link.start, title, link.videoId ? 'YouTube video' : 'YouTube playlist', this.now(), title);
      this.db
        .prepare(
          `DELETE FROM videos WHERE saved = 0 AND id NOT IN
           (SELECT id FROM videos WHERE saved = 0 ORDER BY played_at DESC, id DESC LIMIT ?)`,
        )
        .run(RECENT_VIDEOS);
      return toVideo(row!);
    });
  }

  getVideo(id: number): Video {
    const row = this.db.prepare('SELECT * FROM videos WHERE id = ?').get(id);
    if (!row) throw new Error('This video is no longer in your list.');
    return toVideo(row);
  }

  setVideoSaved(id: number, saved: boolean): void {
    this.db.prepare('UPDATE videos SET saved = ? WHERE id = ?').run(Number(saved), id);
  }

  removeVideo(id: number): void {
    this.db.prepare('DELETE FROM videos WHERE id = ?').run(id);
  }

  listPresets(): Preset[] {
    return this.db
      .prepare('SELECT id, name, mix FROM ambient_presets ORDER BY name')
      .all()
      .map((r) => ({ id: Number(r.id), name: String(r.name), mix: JSON.parse(String(r.mix)) as Mix }));
  }

  savePreset(name: string, mix: Mix): Preset {
    const clean = name.trim();
    if (!clean) throw new Error('Give the preset a name.');
    const sounds = AMBIENT_SOUNDS.filter((s) => mix[s] !== undefined);
    if (sounds.length === 0) throw new Error('Play at least one sound first.');
    const kept = Object.fromEntries(sounds.map((s) => [s, Math.min(1, Math.max(0, Number(mix[s])))])) as Mix;
    const row = this.db
      .prepare(
        `INSERT INTO ambient_presets (name, mix) VALUES (?, ?)
         ON CONFLICT (name) DO UPDATE SET mix = excluded.mix RETURNING id, name`,
      )
      .get(clean, JSON.stringify(kept));
    return { id: Number(row!.id), name: String(row!.name), mix: kept };
  }

  removePreset(id: number): void {
    this.db.prepare('DELETE FROM ambient_presets WHERE id = ?').run(id);
  }

  // Helpers

  private useTopic(subjectId: number, topicName: string): number {
    const name = topicName.trim();
    if (!name) throw new Error('Type a topic first.');
    const now = this.now();
    const row = this.db
      .prepare(
        `INSERT INTO topics (subject_id, name, created_at, last_used_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (subject_id, name) DO UPDATE SET last_used_at = excluded.last_used_at RETURNING id`,
      )
      .get(subjectId, name, now, now);
    return Number(row!.id);
  }

  private insertNote(sessionId: number | null, subjectId: number, topicId: number, doc: DocNode): Note {
    const now = this.now();
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO notes (session_id, subject_id, topic_id, content, text, preview, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(sessionId, subjectId, topicId, JSON.stringify(doc), plainText(doc), previewOf(doc), now, now);
    this.reindex(Number(lastInsertRowid));
    return this.getNote(Number(lastInsertRowid));
  }

  private updateNote(id: number, doc: DocNode): Note {
    this.db
      .prepare('UPDATE notes SET content = ?, text = ?, preview = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(doc), plainText(doc), previewOf(doc), this.now(), id);
    this.reindex(id);
    return this.getNote(id);
  }

  private reindex(noteId: number): void {
    this.db.prepare('DELETE FROM notes_fts WHERE rowid = ?').run(noteId);
    this.db
      .prepare(
        `INSERT INTO notes_fts (rowid, text, topic, subject, tags)
         SELECT n.id, n.text, t.name, s.name,
                COALESCE((SELECT group_concat(tag, ' ') FROM note_tags WHERE note_id = n.id), '')
         FROM notes n JOIN topics t ON t.id = n.topic_id JOIN subjects s ON s.id = n.subject_id WHERE n.id = ?`,
      )
      .run(noteId);
  }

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

function toVideo(r: Row): Video {
  return {
    id: Number(r.id),
    videoId: r.video_id === null ? null : String(r.video_id),
    listId: r.list_id === null ? null : String(r.list_id),
    start: Number(r.start),
    title: String(r.title),
    saved: r.saved === 1,
  };
}

function toNoteSummary(r: Row): NoteSummary {
  return {
    id: Number(r.id),
    sessionId: r.session_id === null ? null : Number(r.session_id),
    subjectId: Number(r.subject_id),
    subjectName: String(r.subject_name),
    subjectColor: String(r.subject_color),
    topicId: Number(r.topic_id),
    topicName: String(r.topic_name),
    date: Number(r.started_at ?? r.created_at),
    durationMs: r.duration === null ? null : Number(r.duration),
    preview: String(r.preview),
    pinned: r.pinned === 1,
    tags: JSON.parse(String(r.tags)) as string[],
  };
}

function toNote(r: Row): Note {
  return { ...toNoteSummary(r), content: String(r.content) };
}
