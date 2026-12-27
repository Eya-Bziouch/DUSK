import { useCallback, useEffect, useState } from 'react';
import type { UnclearItem } from '../../shared/types';
import { shortDate } from '../lib/dates';
import { messageOf, useApp } from '../state/app';
import { SubjectMark } from '../decor/Sticker';
import { Art } from '../decor/drawings';

/** Everything written under "What is still unclear", from all notes. */
export function UnclearList() {
  const notes = useApp((s) => s.notes);
  const { notify, openNoteById } = useApp.getState();
  const [items, setItems] = useState<UnclearItem[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);

  const load = useCallback(
    () => window.dusk.listUnclear().then(setItems, (e: unknown) => notify(messageOf(e), { error: true })),
    [notify],
  );
  useEffect(() => void load(), [load]);

  const toggle = async (item: UnclearItem) => {
    try {
      await window.dusk.resolveUnclear(item, !item.resolved);
    } catch (e) {
      notify(messageOf(e), { error: true });
    }
    await load();
  };

  if (!items) return null;
  const open = items.filter((i) => !i.resolved);
  const shown = showResolved ? items : open;
  const byNote = notes
    .map((note) => ({ note, items: shown.filter((i) => i.noteId === note.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto flex h-full w-full max-w-3xl flex-col">
      <header className="flex items-end justify-between px-1 pb-4">
        <div>
          <h1 className="flex items-center gap-3 font-display text-3xl">Still unclear <Art name="notebook" /></h1>
          <p className="mt-1 text-muted">
            {open.length === 0 ? 'Nothing left to clear up.' : open.length === 1 ? '1 open question' : `${open.length} open questions`}
          </p>
        </div>
        {items.length > open.length && (
          <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" className="size-4 accent-(--accent)" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
            Show resolved ({items.length - open.length})
          </label>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 && (
          <p className="rounded-3xl bg-card p-8 text-muted">
            Lines you write under “What is still unclear” in any note are gathered here, so you can come back to them.
          </p>
        )}
        {byNote.map(({ note, items: own }) => (
          <section key={note.id} className="mb-3 rounded-2xl bg-card px-6 py-4">
            <button type="button" onClick={() => openNoteById(note.id)} className="flex max-w-full items-center gap-2 rounded-lg text-sm text-muted hover:text-text">
              <SubjectMark id={note.subjectId} color={note.subjectColor} />
              <span className="truncate">{note.subjectName}: {note.topicName}</span>
              <span className="digits shrink-0">{shortDate(note.date)}</span>
            </button>
            <ul className="mt-2 grid gap-1">
              {own.map((item) => (
                <li key={item.path.join('.')}>
                  <label className="flex cursor-pointer items-start gap-3 py-1">
                    <input type="checkbox" aria-label={`Resolved: ${item.text}`} className="mt-1 size-4 shrink-0 accent-(--success)" checked={item.resolved} onChange={() => void toggle(item)} />
                    <span className={`whitespace-pre-line ${item.resolved ? 'text-muted line-through' : ''}`}>{item.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
