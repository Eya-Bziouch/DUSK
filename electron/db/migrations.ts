import type { DatabaseSync } from 'node:sqlite';

/**
 * Each entry upgrades the database by one version. Never edit an entry that has shipped:
 * add a new one at the end instead.
 */
export const MIGRATIONS: readonly string[] = [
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

export function migrate(db: DatabaseSync, migrations: readonly string[] = MIGRATIONS): void {
  const from = schemaVersion(db);
  if (from > migrations.length) {
    throw new Error('This data was created by a newer version of the app. Please update the app to open it.');
  }
  for (let i = from; i < migrations.length; i++) {
    transaction(db, () => {
      db.exec(migrations[i]!);
      db.exec(`PRAGMA user_version = ${i + 1}`);
    });
  }
}
