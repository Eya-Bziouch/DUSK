import { ChevronRight, Pin } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { NoteSummary } from '../../shared/types';
import { shortDate } from '../lib/dates';
import { SubjectMark } from '../decor/Sticker';

interface Branch {
  id: number;
  name: string;
  color: string;
  count: number;
  topics: { id: number; name: string; notes: NoteSummary[] }[];
}

function toTree(notes: readonly NoteSummary[]): Branch[] {
  const subjects = new Map<number, Branch>();
  for (const n of notes) {
    const subject = subjects.get(n.subjectId) ?? { id: n.subjectId, name: n.subjectName, color: n.subjectColor, count: 0, topics: [] };
    subjects.set(n.subjectId, subject);
    subject.count++;
    let topic = subject.topics.find((t) => t.id === n.topicId);
    if (!topic) subject.topics.push((topic = { id: n.topicId, name: n.topicName, notes: [] }));
    topic.notes.push(n);
  }
  const sorted = [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const s of sorted) s.topics.sort((a, b) => a.name.localeCompare(b.name));
  return sorted;
}

interface Props {
  notes: NoteSummary[];
  openId: number | null;
  onOpen: (id: number) => void;
  /** Filtered lists are short, so show everything. */
  expandAll: boolean;
}

export function NoteTree({ notes, openId, onOpen, expandAll }: Props) {
  const tree = useMemo(() => toTree(notes), [notes]);
  const pinned = notes.filter((n) => n.pinned);
  const open = notes.find((n) => n.id === openId);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (key: string, byDefault: boolean) => toggled[key] ?? byDefault;
  const toggle = (key: string, value: boolean) => setToggled((t) => ({ ...t, [key]: value }));

  return (
    <div className="grid grid-cols-1 gap-4">
      {pinned.length > 0 && (
        <section aria-label="Pinned notes">
          <h3 className="flex items-center gap-1.5 px-2 pb-1 text-sm text-muted"><Pin size={13} /> Pinned</h3>
          <ul>{pinned.map((n) => <NoteRow key={n.id} note={n} open={n.id === openId} onOpen={onOpen} showTopic />)}</ul>
        </section>
      )}
      <ul>
        {tree.map((s) => {
          const subjectOpen = isOpen(`s${s.id}`, true);
          return (
            <li key={s.id} className="mb-1.5">
              <Toggle open={subjectOpen} onToggle={() => toggle(`s${s.id}`, !subjectOpen)} count={s.count}>
                <SubjectMark id={s.id} color={s.color} />
                <span className="truncate font-semibold">{s.name}</span>
              </Toggle>
              {subjectOpen && (
                <ul className="pl-4">
                  {s.topics.map((t) => {
                    const topicOpen = isOpen(`t${t.id}`, expandAll || open?.topicId === t.id || notes.length <= 12);
                    return (
                      <li key={t.id}>
                        <Toggle open={topicOpen} onToggle={() => toggle(`t${t.id}`, !topicOpen)} count={t.notes.length}>
                          <span className="truncate">{t.name}</span>
                        </Toggle>
                        {topicOpen && (
                          <ul className="pl-5">
                            {t.notes.map((n) => <NoteRow key={n.id} note={n} open={n.id === openId} onOpen={onOpen} />)}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Toggle({ open, onToggle, count, children }: { open: boolean; onToggle: () => void; count: number; children: React.ReactNode }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left transition hover:bg-bg">
      <ChevronRight size={14} className={`shrink-0 text-muted transition ${open ? 'rotate-90' : ''}`} />
      {children}
      <span className="digits ml-auto pl-2 text-sm text-muted">{count}</span>
    </button>
  );
}

function NoteRow({ note, open, onOpen, showTopic = false }: { note: NoteSummary; open: boolean; onOpen: (id: number) => void; showTopic?: boolean }) {
  return (
    <li>
      <button
        type="button"
        aria-current={open || undefined}
        onClick={() => onOpen(note.id)}
        className={`flex h-8 w-full items-baseline gap-2.5 rounded-lg px-2 text-left text-sm leading-8 transition ${open ? 'bg-selected text-on-selected' : 'hover:bg-bg'}`}
      >
        <span className="digits shrink-0">{shortDate(note.date)}</span>
        <span className={`truncate ${open ? '' : 'text-muted'}`}>{showTopic ? note.topicName : note.preview || 'Empty note'}</span>
      </button>
    </li>
  );
}
