import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate, MIGRATIONS, schemaVersion } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { Timer } from '../electron/timer';
import { elapsed, HOUR, MINUTE } from '../shared/time';

const T0 = new Date(2026, 11, 27, 10).getTime();
let now = T0;
let db: DatabaseSync;
let store: Store;
let subjectId: number;
const clock = () => now;
const input = (name: string) => ({ name, color: '#AA87AF', weeklyGoalMinutes: null, archived: false });

beforeEach(() => {
  now = T0;
  db = new DatabaseSync(':memory:');
  migrate(db);
  store = new Store(db, clock);
  subjectId = store.createSubject(input('Databases')).id;
});

describe('migrations', () => {
  it('reach the latest version and can run again safely', () => {
    migrate(db);
    expect(schemaVersion(db)).toBe(MIGRATIONS.length);
    expect(store.listSubjects()).toHaveLength(1);
  });
  it('roll back completely when one fails', () => {
    const broken = [...MIGRATIONS, 'CREATE TABLE extra (id INTEGER); SELECT nonsense;'];
    expect(() => migrate(db, broken)).toThrow();
    expect(schemaVersion(db)).toBe(MIGRATIONS.length);
    expect(db.prepare(`SELECT 1 FROM sqlite_master WHERE name = 'extra'`).get()).toBeUndefined();
  });
  it('refuse data from a newer version', () => {
    db.exec('PRAGMA user_version = 999');
    expect(() => migrate(db)).toThrow(/newer version/);
  });
});

describe('subjects and topics', () => {
  it('rejects duplicate and empty names', () => {
    expect(() => store.createSubject(input(' databases '))).toThrow(/already/);
    expect(() => store.createSubject(input('  '))).toThrow(/name/);
  });
  it('reuses a topic regardless of case and lists the latest first', () => {
    for (const topic of ['Indexes', 'Joins', 'indexes ']) {
      store.startSession(subjectId, topic);
      now += HOUR;
      store.stopSession();
    }
    expect(store.listTopics(subjectId).map((t) => t.name)).toEqual(['Indexes', 'Joins']);
  });
  it('preselects the last subject unless it is archived', () => {
    store.startSession(subjectId, 'Indexes');
    store.stopSession();
    expect(store.getLastSubjectId()).toBe(subjectId);
    store.updateSubject(subjectId, { ...input('Databases'), archived: true });
    expect(store.getLastSubjectId()).toBeNull();
  });
});

describe('sessions', () => {
  it('does not count paused time', () => {
    store.startSession(subjectId, 'Indexes');
    now += 10 * MINUTE;
    store.pauseSession();
    now += HOUR;
    store.resumeSession();
    now += 5 * MINUTE;
    expect(elapsed(store.stopSession().segments, now)).toBe(15 * MINUTE);
  });
  it('allows only one active session', () => {
    store.startSession(subjectId, 'Indexes');
    expect(() => store.startSession(subjectId, 'Joins')).toThrow(/already running/);
  });
  it('ends a paused session at its last studied moment', () => {
    store.startSession(subjectId, 'Indexes');
    now += MINUTE;
    store.pauseSession();
    now += HOUR;
    expect(store.stopSession().endedAt).toBe(T0 + MINUTE);
  });
  it('restores a deleted session with its note', () => {
    store.startSession(subjectId, 'Indexes');
    const { id } = store.stopSession();
    store.saveNote({ sessionId: id, content: '{"type":"doc"}' });
    store.deleteSession(id);
    expect(store.listSessions()).toHaveLength(0);
    store.restoreSession(id);
    expect(store.listSessions()[0]?.noteId).not.toBeNull();
  });
  it('does not bring back a note deleted earlier', () => {
    store.startSession(subjectId, 'Indexes');
    const { id } = store.stopSession();
    store.deleteNote(store.saveNote({ sessionId: id, content: '{"type":"doc"}' }).id);
    now += MINUTE;
    store.deleteSession(id);
    store.restoreSession(id);
    expect(store.getNoteForSession(id)).toBeNull();
  });
  it('lists the sessions of a period, including one that crosses into it', () => {
    now = new Date(2026, 11, 27, 23, 30).getTime();
    store.startSession(subjectId, 'Late');
    now += HOUR;
    store.stopSession();
    const midnight = new Date(2026, 11, 28).getTime();
    expect(store.listSessions(midnight, midnight + HOUR)).toHaveLength(1);
    expect(store.listSessions(0, midnight)).toHaveLength(1);
    expect(store.listSessions(midnight + HOUR)).toHaveLength(0);
  });
});

describe('notes', () => {
  it('updates the same note on every autosave', () => {
    store.startSession(subjectId, 'Indexes');
    const { id } = store.stopSession();
    const first = store.saveNote({ sessionId: id, content: '{"type":"doc"}' });
    const second = store.saveNote({ sessionId: id, content: '{"type":"doc","content":[]}' });
    expect(second).toMatchObject({ id: first.id, content: '{"type":"doc","content":[]}' });
  });
});

describe('timer safety', () => {
  it('recovers a crashed session up to the last heartbeat', () => {
    const timer = new Timer(store, clock);
    timer.start(subjectId, 'Indexes');
    for (let i = 0; i < 12; i++) { now += 5000; timer.tick(); }
    now += 3 * HOUR;

    const relaunched = new Timer(new Store(db, clock), clock);
    const state = relaunched.state();
    expect(state.needsRecovery).toBe(true);
    expect(elapsed(state.active!.segments, now)).toBe(MINUTE);
    expect(() => relaunched.pause()).toThrow(/interrupted/);

    relaunched.acceptRecovery();
    now += MINUTE;
    expect(elapsed(relaunched.stop().segments, now)).toBe(2 * MINUTE);
  });

  it('asks about sleep, and removes or keeps the time', () => {
    for (const keep of [true, false]) {
      const timer = new Timer(store, clock);
      timer.start(subjectId, 'Indexes');
      now += 5000;
      expect(timer.tick()).toBe(false);
      now += HOUR;
      expect(timer.tick()).toBe(true);
      expect(() => timer.stop()).toThrow(/asleep/);
      timer.resolveGap(keep);
      now += 5000;
      expect(elapsed(timer.stop().segments, now)).toBe(keep ? HOUR + 10_000 : 10_000);
    }
  });

  it('extends the question when the PC sleeps twice before an answer', () => {
    const timer = new Timer(store, clock);
    timer.start(subjectId, 'Indexes');
    now += HOUR;
    timer.tick();
    now += HOUR;
    timer.tick();
    expect(timer.state().gap).toEqual({ from: T0, to: T0 + 2 * HOUR });
  });

  it('ignores sleep while paused', () => {
    const timer = new Timer(store, clock);
    timer.start(subjectId, 'Indexes');
    timer.pause();
    now += HOUR;
    expect(timer.tick()).toBe(false);
  });
});
