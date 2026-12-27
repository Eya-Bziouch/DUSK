import type { DatabaseSync } from 'node:sqlite';
import { plainText, previewOf, type DocNode } from '../../shared/note';

type Migration = string | ((db: DatabaseSync) => void);

/**
 * Each entry upgrades the database by one version. Never edit an entry that has shipped:
 * add a new one at the end instead.
 */
export const MIGRATIONS: readonly Migration[] = [
  `
  CREATE TABLE subjects (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    color TEXT NOT NULL,
    weekly_goal_minutes INTEGER,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE topics (
    id INTEGER PRIMARY KEY,
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    name TEXT NOT NULL COLLATE NOCASE,
    created_at INTEGER NOT NULL,
    last_used_at INTEGER NOT NULL,
    UNIQUE (subject_id, name)
  ) STRICT;

  CREATE TABLE sessions (
    id INTEGER PRIMARY KEY,
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    topic_id INTEGER NOT NULL REFERENCES topics(id),
    kind TEXT NOT NULL DEFAULT 'stopwatch' CHECK (kind IN ('stopwatch', 'pomodoro', 'countdown')),
    status TEXT NOT NULL CHECK (status IN ('running', 'paused', 'finished')),
    started_at INTEGER NOT NULL,
    ended_at INTEGER,
    last_seen_at INTEGER NOT NULL,
    deleted_at INTEGER
  ) STRICT;
  CREATE INDEX sessions_started ON sessions(started_at);
  CREATE UNIQUE INDEX one_active_session ON sessions((1)) WHERE status <> 'finished';

  CREATE TABLE segments (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    start_at INTEGER NOT NULL,
    end_at INTEGER,
    CHECK (end_at IS NULL OR end_at >= start_at)
  ) STRICT;
  CREATE INDEX segments_session ON segments(session_id);

  CREATE TABLE notes (
    id INTEGER PRIMARY KEY,
    session_id INTEGER REFERENCES sessions(id),
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    topic_id INTEGER NOT NULL REFERENCES topics(id),
    content TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  ) STRICT;
  CREATE UNIQUE INDEX one_note_per_session ON notes(session_id) WHERE deleted_at IS NULL AND session_id IS NOT NULL;

  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  `,

  // 2: pinning, tags, images and full-text search
  (db) => {
    db.exec(`
      ALTER TABLE notes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE notes ADD COLUMN preview TEXT NOT NULL DEFAULT '';

      CREATE TABLE note_tags (
        note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
        tag TEXT NOT NULL COLLATE NOCASE,
        PRIMARY KEY (note_id, tag)
      ) STRICT;

      CREATE TABLE images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL) STRICT;

      CREATE VIRTUAL TABLE notes_fts USING fts5(text, topic, subject, tags, tokenize = "unicode61 remove_diacritics 2");
    `);
    const update = db.prepare('UPDATE notes SET preview = ?, text = ? WHERE id = ?');
    for (const row of db.prepare('SELECT id, content FROM notes').all()) {
      const doc = JSON.parse(String(row.content)) as DocNode;
      update.run(previewOf(doc), plainText(doc), Number(row.id));
    }
    db.exec(`
      INSERT INTO notes_fts (rowid, text, topic, subject, tags)
      SELECT n.id, n.text, t.name, s.name, '' FROM notes n
      JOIN topics t ON t.id = n.topic_id JOIN subjects s ON s.id = n.subject_id;
    `);
  },

  // 3: sound panel
  `
  CREATE TABLE playlists (
    id INTEGER PRIMARY KEY,
    uri TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE videos (
    id INTEGER PRIMARY KEY,
    video_id TEXT,
    list_id TEXT,
    start INTEGER NOT NULL DEFAULT 0,
    title TEXT NOT NULL,
    saved INTEGER NOT NULL DEFAULT 0,
    played_at INTEGER NOT NULL,
    CHECK (video_id IS NOT NULL OR list_id IS NOT NULL)
  ) STRICT;
  CREATE UNIQUE INDEX one_row_per_video ON videos(COALESCE(video_id, ''), COALESCE(list_id, ''));

  CREATE TABLE ambient_presets (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE,
    mix TEXT NOT NULL
  ) STRICT;
  `,

  // 4: Pomodoro and countdown, tasks, scratchpad
  `
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    subject_id INTEGER REFERENCES subjects(id),
    status TEXT NOT NULL CHECK (status IN ('todo', 'doing', 'done')),
    due TEXT,
    priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high')),
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    completed_at INTEGER,
    deleted_at INTEGER
  ) STRICT;

  ALTER TABLE sessions ADD COLUMN target_ms INTEGER;
  ALTER TABLE sessions ADD COLUMN break_ms INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE sessions ADD COLUMN base_ms INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE sessions ADD COLUMN break_started_at INTEGER;
  ALTER TABLE sessions ADD COLUMN rounds INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE sessions ADD COLUMN task_id INTEGER REFERENCES tasks(id);
  CREATE INDEX sessions_task ON sessions(task_id);

  CREATE TABLE scratchpad (id INTEGER PRIMARY KEY CHECK (id = 1), content TEXT NOT NULL, updated_at INTEGER NOT NULL) STRICT;
  `,

  // 5: habits
  `
  CREATE TABLE habits (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    deleted_at INTEGER
  ) STRICT;
  CREATE TABLE habit_days (
    habit_id INTEGER NOT NULL REFERENCES habits(id),
    day TEXT NOT NULL,
    PRIMARY KEY (habit_id, day)
  ) STRICT, WITHOUT ROWID;
  `,
];

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function schemaVersion(db: DatabaseSync): number {
  return Number(db.prepare('PRAGMA user_version').get()?.user_version ?? 0);
}

export function migrate(db: DatabaseSync, migrations: readonly Migration[] = MIGRATIONS): void {
  const from = schemaVersion(db);
  if (from > migrations.length) {
    throw new Error('This data was created by a newer version of the app. Please update the app to open it.');
  }
  for (let i = from; i < migrations.length; i++) {
    transaction(db, () => {
      const step = migrations[i]!;
      if (typeof step === 'string') db.exec(step);
      else step(db);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
