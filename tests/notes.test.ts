import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { migrate, MIGRATIONS } from '../electron/db/migrations';
import { Store } from '../electron/db/store';
import { planExport, safeName } from '../electron/export';
import { toMarkdown } from '../shared/markdown';
import { NOTE_TEMPLATE, plainText, previewOf, setResolved, unclearEntries, type DocNode } from '../shared/note';
import { SEARCH_MARK } from '../shared/types';

const text = (t: string, ...marks: string[]): DocNode => ({ type: 'text', text: t, marks: marks.map((type) => ({ type })) });
const p = (...content: (DocNode | string)[]): DocNode => ({ type: 'paragraph', content: content.map((c) => (typeof c === 'string' ? text(c) : c)) });
const h = (level: number, t: string): DocNode => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const li = (...content: DocNode[]): DocNode => ({ type: 'listItem', content });
const task = (checked: boolean, t: string): DocNode => ({ type: 'taskItem', attrs: { checked }, content: [p(t)] });
const doc = (...content: DocNode[]): DocNode => ({ type: 'doc', content });
const md = (...content: DocNode[]) => toMarkdown(doc(...content), (s) => s).trimEnd();

describe('unclear items', () => {
  const note = doc(
    h(3, 'What I learned'), p('Known'),
    h(3, 'What is still unclear'), p('Why B+ trees?'), p(),
    { type: 'bulletList', content: [li(p('Hash indexes'))] },
    { type: 'taskList', content: [task(true, 'Fill factor'), task(false, 'Covering index')] },
    h(4, 'Sub-question'), p('Deeper'),
    h(3, 'Next step'), p('Practice'),
  );

  it('collects paragraphs and list items from that section only', () => {
    expect(unclearEntries(note).map((e) => [e.text, e.resolved])).toEqual([
      ['Why B+ trees?', false], ['Hash indexes', false], ['Fill factor', true], ['Covering index', false], ['Deeper', false],
    ]);
  });
  it('marks every kind of item without touching the others', () => {
    for (const entry of unclearEntries(note)) {
      const changed = setResolved(note, entry.path, entry.text, !entry.resolved)!;
      expect(unclearEntries(changed).filter((e, i) => e.resolved !== unclearEntries(note)[i]!.resolved).map((e) => e.text)).toEqual([entry.text]);
    }
  });
  it('refuses when the text has changed', () => {
    expect(setResolved(note, [3], 'Something else', true)).toBeNull();
    expect(setResolved(note, [99, 0], 'x', true)).toBeNull();
  });
});

describe('markdown', () => {
  it('writes formatting, links and code', () => {
    expect(md(p('Use ', text('EXPLAIN', 'code'), ' and ', text('read ', 'bold'), 'it'))).toBe('Use `EXPLAIN` and **read** it');
    expect(md(p({ type: 'text', text: 'docs', marks: [{ type: 'link', attrs: { href: 'https://a.b/c_(d)' } }] }))).toBe('[docs](<https://a.b/c_(d)>)');
    expect(md({ type: 'codeBlock', attrs: { language: 'sql' }, content: [text('SELECT *\nFROM t;')] })).toBe('```sql\nSELECT *\nFROM t;\n```');
  });
  it('escapes text that looks like Markdown', () => {
    expect(md(p('# not a heading'))).toBe('\\# not a heading');
    expect(md(p('1. not a list'))).toBe('1\\. not a list');
    expect(md(p('snake_case * 2 <b>'))).toBe('snake\\_case \\* 2 \\<b\\>');
  });
  it('writes nested and task lists', () => {
    expect(md({ type: 'bulletList', content: [li(p('a'), { type: 'orderedList', content: [li(p('b')), li(p('c'))] }), li(p('d'))] }))
      .toBe('- a\n  1. b\n  2. c\n- d');
    expect(md({ type: 'taskList', content: [task(true, 'done'), task(false, 'open')] })).toBe('- [x] done\n- [ ] open');
  });
  it('strikes resolved items and skips empty paragraphs', () => {
    expect(md({ ...p('Solved'), attrs: { resolved: true } }, p(), p('Open'))).toBe('~~Solved~~\n\nOpen');
  });
  it('keeps a code fence longer than the backticks inside', () => {
    expect(md({ type: 'codeBlock', content: [text('```')] })).toBe('````\n```\n````');
  });
});

describe('notes in the database', () => {
  let now = new Date(2026, 11, 27, 10).getTime();
  let store: Store;
  let subjectId: number;
  const input = (name: string) => ({ name, color: '#AA87AF', weeklyGoalMinutes: null, archived: false });
  const write = (topic: string, ...content: DocNode[]) =>
    store.saveNote({ noteId: store.createNote(subjectId, topic).id, content: JSON.stringify(doc(...content)) });
  const find = (q: string) => store.searchNotes(q).map((hit) => store.getNote(hit.noteId).topicName);

  beforeEach(() => {
    const db = new DatabaseSync(':memory:');
    migrate(db);
    store = new Store(db, () => now);
    subjectId = store.createSubject(input('Bases de données')).id;
  });

  it('upgrades notes written with the first version', () => {
    const db = new DatabaseSync(':memory:');
    migrate(db, MIGRATIONS.slice(0, 1));
    db.exec(`INSERT INTO subjects VALUES (1, 'Databases', '#AA87AF', NULL, 0, 0); INSERT INTO topics VALUES (1, 1, 'Indexes', 0, 0)`);
    db.prepare(`INSERT INTO notes VALUES (1, NULL, 1, 1, ?, '', 5, 5, NULL)`).run(JSON.stringify(doc(h(3, 'What I studied'), p('B-trees'))));
    migrate(db);
    const old = new Store(db);
    expect(old.listNotes()).toMatchObject([{ preview: 'B-trees', topicName: 'Indexes', date: 5, pinned: false, tags: [], durationMs: null }]);
    expect(old.searchNotes('trees')).toHaveLength(1);
  });

  it('searches text, topic, subject and tags, ignoring accents and case', () => {
    write('Indexes', p('Un index accélère la recherche'));
    const joins = write('Joins', p('Hash join'));
    store.setTags(joins.id, ['exam']);
    expect(find('ACCELERE')).toEqual(['Indexes']);
    expect(find('rech index')).toEqual(['Indexes']);
    expect(find('exam')).toEqual(['Joins']);
    expect(find('donnees').sort()).toEqual(['Indexes', 'Joins']);
    expect(find('" OR * (')).toEqual([]);
    expect(store.searchNotes('hash')[0]?.snippet).toContain(`${SEARCH_MARK.start}Hash${SEARCH_MARK.end}`);
  });

  it('follows edits, renames, deletion and undo', () => {
    const note = write('Indexes', p('alpha'));
    store.saveNote({ noteId: note.id, content: JSON.stringify(doc(p('beta'))) });
    expect([find('alpha'), find('beta')]).toEqual([[], ['Indexes']]);
    store.updateSubject(subjectId, input('Renamed'));
    expect(find('renamed')).toEqual(['Indexes']);
    store.deleteNote(note.id);
    expect(find('beta')).toEqual([]);
    store.restoreNote(note.id);
    expect(find('beta')).toEqual(['Indexes']);
  });

  it('cleans tags and reuses their spelling', () => {
    const a = store.createNote(subjectId, 'A');
    const b = store.createNote(subjectId, 'B');
    expect(store.setTags(a.id, ['#Exam', ' exam ', '', 'to  review'])).toEqual(['Exam', 'to review']);
    expect(store.setTags(b.id, ['EXAM'])).toEqual(['Exam']);
  });

  it('takes date and duration from the session', () => {
    store.startSession(subjectId, 'Indexes');
    const start = now;
    now += 90_000;
    const session = store.stopSession();
    expect(store.saveNote({ sessionId: session.id, content: JSON.stringify(doc(p('x'))) })).toMatchObject({ date: start, durationMs: 90_000 });
  });

  it('does not restore a note over a newer one', () => {
    store.startSession(subjectId, 'Indexes');
    const { id } = store.stopSession();
    const first = store.saveNote({ sessionId: id, content: JSON.stringify(doc(p('old'))) });
    store.deleteNote(first.id);
    store.saveNote({ sessionId: id, content: JSON.stringify(doc(p('new'))) });
    expect(() => store.restoreNote(first.id)).toThrow(/newer note/);
  });

  it('lists and resolves unclear items', () => {
    write('Indexes', h(3, 'What is still unclear'), p('Why?'));
    store.resolveUnclear(store.listUnclear()[0]!, true);
    expect(store.listUnclear()).toMatchObject([{ text: 'Why?', resolved: true }]);
  });

  it('plans an export with stable, unique names and images', () => {
    const src = store.saveImage('image/png', new Uint8Array([1, 2, 3]));
    write('A/B', p('one'));
    const second = write('A/B', p('two'), { type: 'image', attrs: { src } });
    const files = planExport(store.allNotes(), (n) => n.id === second.id, (id) => store.getImage(id));
    expect(files.map((f) => f.path)).toEqual([
      expect.stringMatching(/^Bases de données\/images\/[0-9a-f]{16}\.png$/),
      'Bases de données/2026-12-27 A-B (2).md',
    ]);
    expect(files[1]!.data).toMatch(/^---\nsubject: "Bases de données"\n[\s\S]*# A\/B\n\ntwo\n\n!\[\]\(images\/[0-9a-f]{16}\.png\)\n$/);
  });

  it('refuses files that are not images', () => {
    expect(() => store.saveImage('image/svg+xml', new Uint8Array(1))).toThrow(/PNG/);
  });
});

it('makes names Windows accepts', () => {
  expect(['CON', 'a:b?', 'end. ', '...', 'C++'].map(safeName)).toEqual(['_CON', 'a-b-', 'end', '_', 'C++']);
});

it('previews the first written line', () => {
  expect(previewOf(NOTE_TEMPLATE)).toBe('');
  expect(previewOf(doc(h(3, 'Title'), p(), p('Hello  there')))).toBe('Hello there');
  expect(plainText(doc(p('a'), p('b')))).toBe('a\nb');
});
