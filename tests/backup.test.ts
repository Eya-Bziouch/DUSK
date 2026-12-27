import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyRestore, confirmRestore, DATABASE, discardBackup, examineBackup, writeBackup } from '../electron/backup';
import { migrate, MIGRATIONS } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { trayMenu, trayText } from '../electron/tray';
import { MINUTE } from '../shared/time';

vi.mock('electron', () => ({ Menu: {}, Tray: class {} }));

let dir: string;
let clock = new Date(2026, 11, 27, 12).getTime();
const open: DatabaseSync[] = [];
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'dusk-test-'));
});
afterEach(() => {
  for (const db of open.splice(0)) if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
});

function openStore(file = join(dir, DATABASE)) {
  const db = new DatabaseSync(file);
  open.push(db);
  db.exec('PRAGMA journal_mode = WAL');
  migrate(db);
  return { db, store: new Store(db, () => clock) };
}

function study(store: Store, topic: string, subject = 'Bases de données') {
  const found = store.listSubjects().find((s) => s.name === subject);
  const { id } = found ?? store.createSubject({ name: subject, color: '#AA87AF', weeklyGoalMinutes: null, archived: false });
  store.startSession(id, topic);
  clock += 30 * MINUTE;
  return store.stopSession();
}

const topics = (store: Store) => store.listSessions().map((s) => s.topicName).sort();

describe('backup', () => {
  it('brings everything back, and keeps the replaced data', () => {
    const { db, store } = openStore();
    study(store, 'Indexes');
    const file = join(dir, 'copy.db');
    writeBackup(db, dir, file);
    study(store, 'Joins');
    writeBackup(db, dir, join(dir, 'later.db'));
    expect(examineBackup(dir, file)).toMatchObject({ sessions: 1, notes: 0 });
    expect(topics(store)).toEqual(['Indexes', 'Joins']);
    confirmRestore(dir);
    // The app was killed here: the newest changes are only in the write-ahead log.
    db.close();
    expect(applyRestore(dir)).toBe(true);
    expect(topics(openStore().store)).toEqual(['Indexes']);
    const kept = readdirSync(dir).find((f) => f.startsWith('dusk-before-restore-'))!;
    expect(topics(openStore(join(dir, kept)).store)).toEqual(['Indexes', 'Joins']);
    expect(applyRestore(dir)).toBe(false);
  });

  it('refuses other files and leaves the data alone', () => {
    const { db, store } = openStore();
    study(store, 'Indexes');
    writeFileSync(join(dir, 'photo.db'), 'not a database');
    const other = new DatabaseSync(join(dir, 'other.db'));
    other.exec('CREATE TABLE x (a)');
    other.close();
    const newer = join(dir, 'newer.db');
    writeBackup(db, dir, newer);
    const n = new DatabaseSync(newer);
    n.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
    n.close();
    expect(() => examineBackup(dir, join(dir, 'photo.db'))).toThrow(/not a backup/);
    expect(() => examineBackup(dir, join(dir, 'other.db'))).toThrow(/not a backup/);
    expect(() => examineBackup(dir, newer)).toThrow(/newer version/);
    expect(() => examineBackup(dir, join(dir, DATABASE))).toThrow(/current data/);
    expect(() => writeBackup(db, dir, join(dir, DATABASE))).toThrow(/current data/);
    expect(() => confirmRestore(dir)).toThrow(/Choose a backup/);
    expect(readdirSync(dir).filter((f) => f.includes('candidate'))).toEqual([]);
    expect(topics(store)).toEqual(['Indexes']);
  });

  it('forgets a backup that was not confirmed', () => {
    const { db } = openStore();
    writeBackup(db, dir, join(dir, 'copy.db'));
    examineBackup(dir, join(dir, 'copy.db'));
    discardBackup(dir);
    expect(() => confirmRestore(dir)).toThrow();
    examineBackup(dir, join(dir, 'copy.db'));
    db.close();
    expect(applyRestore(dir)).toBe(false);
  });

  it('upgrades an older backup, and restores over damaged data', () => {
    const old = new DatabaseSync(join(dir, 'old.db'));
    migrate(old, MIGRATIONS.slice(0, 2));
    old.close();
    writeFileSync(join(dir, DATABASE), 'damaged');
    expect(examineBackup(dir, join(dir, 'old.db')).sessions).toBe(0);
    confirmRestore(dir);
    expect(applyRestore(dir)).toBe(true);
    expect(openStore().store.listHabits()).toEqual([]);
    expect(readdirSync(dir).some((f) => f.startsWith('dusk-before-restore-'))).toBe(true);
    expect(existsSync(join(dir, 'old.db'))).toBe(true);
  });
});

it('finds sessions by topic and subject, without accents', () => {
  const { store } = openStore();
  study(store, 'Clés étrangères');
  study(store, 'Indexes');
  study(store, 'Verbs', 'English');
  const search = (q: string) => store.searchSessions(q).map((s) => s.topicName);
  expect(search('cles')).toEqual(['Clés étrangères']);
  expect(search('données ind')).toEqual(['Indexes']);
  expect(search('donnees')).toEqual(['Indexes', 'Clés étrangères']);
  expect([search(' '), search('nothing')]).toEqual([[], []]);
});

describe('tray', () => {
  const nothing = { open: vi.fn(), toggle: vi.fn(), stop: vi.fn(), quit: vi.fn() };
  const labels = (state: Parameters<typeof trayText>[0]) => trayMenu({ ...nothing, state: () => state }, clock).flatMap((i) => i.label ?? []);
  it('shows the time and offers what is possible', () => {
    const { store } = openStore();
    expect(labels({ active: null, needsRecovery: false, gap: null })).toEqual(['Open Dusk', 'Quit']);
    const { id } = store.createSubject({ name: 'A', color: '#AA87AF', weeklyGoalMinutes: null, archived: false });
    store.startSession(id, 'R&D', { mode: { kind: 'pomodoro', focusMinutes: 25, breakMinutes: 5 } });
    clock += MINUTE;
    const state = () => ({ active: store.activeSession(), needsRecovery: false, gap: null });
    expect(trayText(state(), clock)).toBe('Focus 00:24:00, R&D');
    expect(labels(state())).toEqual(['Open Dusk', 'Focus 00:24:00, R&&D', 'Pause', 'Stop and write note', 'Quit']);
    store.pauseSession();
    expect(labels(state())).toContain('Resume');
    expect(trayText(state(), clock)).toContain('(paused)');
    store.resumeSession();
    store.startBreak(clock);
    expect(labels(state())).toContain('Skip the break');
    expect(labels({ ...state(), needsRecovery: true })).not.toContain('Stop and write note');
  });
});
