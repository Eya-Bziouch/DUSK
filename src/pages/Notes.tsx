import { CircleHelp, Download, NotebookText, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { SearchHit } from '../../shared/types';
import { Button, IconButton, inputClass } from '../components/ui';
import { ExportDialog } from '../notes/ExportDialog';
import { NewNoteDialog } from '../notes/NewNoteDialog';
import { NotePane } from '../notes/NotePane';
import { NoteTree } from '../notes/NoteTree';
import { SearchResults } from '../notes/SearchResults';
import { UnclearList } from '../notes/UnclearList';
import { useApp } from '../state/app';
import { SleepingPenguin } from '../decor/SleepingPenguin';

export function Notes() {
  const notes = useApp((s) => s.notes);
  const openId = useApp((s) => s.openNoteId);
  const view = useApp((s) => s.notesView);
  const canCreate = useApp((s) => s.subjects.some((x) => !x.archived));
  const { openNoteById, showUnclear, setPage } = useApp.getState();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<{ query: string; hits: SearchHit[] }>({ query: '', hits: [] });
  const [tag, setTag] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'new' | 'export' | null>(null);

  const searching = query.trim() !== '';
  useEffect(() => {
    if (!query.trim()) return;
    let current = true;
    // `notes` changes after each save, which keeps the results fresh while editing.
    const id = setTimeout(() => void window.dusk.searchNotes(query).then((hits) => current && setResult({ query, hits })), 120);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [query, notes]);

  const tags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))].sort((a, b) => a.localeCompare(b)), [notes]);
  const activeTag = tag !== null && tags.includes(tag) ? tag : null;
  const shown = useMemo(() => (activeTag ? notes.filter((n) => n.tags.includes(activeTag)) : notes), [notes, activeTag]);

  if (notes.length === 0) {
    return (
      <div className="mx-auto max-w-lg pt-10 text-center">
        <div className="mb-6"><SleepingPenguin /></div>
        <h1 className="font-display text-4xl">No notes yet</h1>
        <p className="mt-2 mb-7 text-muted">Stop a study session to write its note, or start one here without a session.</p>
        {canCreate ? (
          <Button variant="primary" onClick={() => setDialog('new')}><Plus size={17} /> New note</Button>
        ) : (
          <Button variant="primary" onClick={() => setPage('study')}>Add your first subject</Button>
        )}
        {dialog === 'new' && <NewNoteDialog onClose={() => setDialog(null)} />}
      </div>
    );
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-[19rem_minmax(0,1fr)] gap-6">
      <aside aria-label="All notes" className="flex min-h-0 flex-col rounded-3xl bg-card py-4">
        <div className="grid gap-3 px-4">
          <div className="flex items-center gap-2">
            <Button className="flex-1" disabled={!canCreate} onClick={() => setDialog('new')}><Plus size={17} /> New note</Button>
            <IconButton label="Export to Markdown" className="size-10" onClick={() => setDialog('export')}><Download size={18} /></IconButton>
          </div>
          <div className="relative">
            <Search size={16} className="absolute top-3.5 left-3.5 text-muted" />
            <input
              type="search"
              aria-label="Search notes"
              placeholder="Search notes"
              className={`${inputClass} pl-10`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
            />
          </div>
          <button
            type="button"
            aria-current={view === 'unclear' || undefined}
            onClick={showUnclear}
            className={`flex h-9 items-center gap-2 rounded-lg px-2 text-left font-medium transition ${view === 'unclear' ? 'bg-selected text-on-selected' : 'hover:bg-bg'}`}
          >
            <CircleHelp size={16} /> Still unclear
          </button>
          {tags.length > 0 && (
            <div role="group" aria-label="Filter by tag" className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto p-0.5">
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={t === activeTag}
                  onClick={() => setTag(t === activeTag ? null : t)}
                  className={`h-7 max-w-full truncate rounded-lg px-2.5 text-sm transition ${t === activeTag ? 'bg-selected text-on-selected' : 'bg-bg text-muted hover:text-text'}`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto border-t border-raised px-3 pt-3">
          {searching ? (
            result.query && <SearchResults hits={result.hits} notes={shown} openId={openId} onOpen={openNoteById} />
          ) : (
            <NoteTree notes={shown} openId={view === 'note' ? openId : null} onOpen={openNoteById} expandAll={activeTag !== null} />
          )}
        </div>
      </aside>
      <section className="min-h-0 min-w-0">
        {view === 'unclear' ? (
          <UnclearList />
        ) : openId !== null ? (
          <NotePane key={openId} noteId={openId} />
        ) : (
          <div className="grid h-full place-content-center justify-items-center gap-3 text-muted">
            <NotebookText size={32} strokeWidth={1.4} />
            <p>Choose a note to read or edit it.</p>
          </div>
        )}
      </section>
      {dialog === 'new' && <NewNoteDialog onClose={() => setDialog(null)} />}
      {dialog === 'export' && <ExportDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
