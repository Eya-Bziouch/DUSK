import { copyFileSync, existsSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { BackupInfo } from '../shared/types';
import { migrate, MIGRATIONS, schemaVersion } from './db/migrations';

export const DATABASE = 'dusk.db';
/** A chosen backup, copied and checked but not confirmed yet. */
const CANDIDATE = 'dusk-restore-candidate.db';
/** A confirmed backup, put in place when the app starts. */
const CONFIRMED = 'dusk-restore.db';

const samePath = (a: string, b: string) => resolve(a).toLowerCase() === resolve(b).toLowerCase();

function remove(file: string): void {
  for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(file + suffix, { force: true });
}

/** Writes everything, images included, to one file. An older backup there is only replaced once the new one is complete. */
export function writeBackup(db: DatabaseSync, dataDir: string, file: string): void {
  if (samePath(file, join(dataDir, DATABASE))) throw new Error('This file holds your current data. Choose another name.');
  const part = `${file}.part`;
  remove(part);
  try {
    db.prepare('VACUUM INTO ?').run(part);
    renameSync(part, file);
  } finally {
    remove(part);
  }
}

/** Copies a backup next to the data and checks that it can be used. Changes nothing yet. */
export function examineBackup(dataDir: string, file: string): BackupInfo {
  if (samePath(file, join(dataDir, DATABASE))) throw new Error('This file holds your current data already.');
  const copy = join(dataDir, CANDIDATE);
  remove(copy);
  let db: DatabaseSync | undefined;
  try {
    copyFileSync(file, copy);
    db = new DatabaseSync(copy);
    let usable = false;
    try {
      const tables = db.prepare(`SELECT COUNT(*) AS n FROM sqlite_schema WHERE type = 'table' AND name IN ('subjects', 'topics', 'sessions', 'segments')`).get();
      usable = Number(tables?.n) === 4 && db.prepare('PRAGMA integrity_check').get()?.integrity_check === 'ok';
    } catch {
      // Not a database at all.
    }
    if (!usable) throw new Error('This file is not a backup, or it is damaged. Nothing was changed.');
    if (schemaVersion(db) > MIGRATIONS.length) throw new Error('This backup was made by a newer version of the app. Nothing was changed.');
    migrate(db);
    const count = (table: string, where: string) => Number(db!.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE deleted_at IS NULL${where}`).get()!.n);
    const last = db.prepare('SELECT MAX(started_at) AS t FROM sessions WHERE deleted_at IS NULL').get()!.t;
    return { sessions: count('sessions', ''), notes: count('notes', ''), lastSession: last === null ? null : Number(last) };
  } catch (error) {
    db?.close();
    db = undefined;
    remove(copy);
    throw error;
  } finally {
    db?.close();
  }
}

export const discardBackup = (dataDir: string) => remove(join(dataDir, CANDIDATE));

/** Marks the examined backup to be put in place at the next start. */
export function confirmRestore(dataDir: string): void {
  const candidate = join(dataDir, CANDIDATE);
  if (!existsSync(candidate)) throw new Error('Choose a backup first.');
  renameSync(candidate, join(dataDir, CONFIRMED));
}

/** Puts a confirmed backup in place, before the database is opened. The replaced data is kept in its own file. */
export function applyRestore(dataDir: string, now = new Date()): boolean {
  remove(join(dataDir, CANDIDATE));
  const confirmed = join(dataDir, CONFIRMED);
  if (!existsSync(confirmed)) return false;
  const current = join(dataDir, DATABASE);
  if (existsSync(current)) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join('-');
    const kept = join(dataDir, `dusk-before-restore-${stamp}.db`);
    let db: DatabaseSync | undefined;
    try {
      // Includes changes that are still in the write-ahead log.
      db = new DatabaseSync(current);
      db.prepare('VACUUM INTO ?').run(kept);
    } catch {
      // Damaged data is kept as it is.
      remove(kept);
      for (const suffix of ['', '-wal']) if (existsSync(current + suffix)) copyFileSync(current + suffix, kept + suffix);
    } finally {
      db?.close();
    }
  }
  remove(current);
  renameSync(confirmed, current);
  return true;
}
