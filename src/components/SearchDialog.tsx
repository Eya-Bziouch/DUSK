import { Clock3, ListMusic, ListTodo, NotebookText, Repeat, Search, Video as VideoIcon, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { matches } from '../../shared/search';
import { dayKey, elapsed, formatDuration } from '../../shared/time';
import type { Habit, SearchHit, Session } from '../../shared/types';
import { shortDate } from '../lib/dates';
import { PAGES } from '../lib/pages';
import { Snippet } from '../notes/SearchResults';
import { attempt, useSound } from '../sound/store';
import { useApp } from '../state/app';

const PER_GROUP = 6;

interface Result {
  key: string;
  icon: LucideIcon;
  title: string;
  detail?: ReactNode;
  side?: string;
  open: () => void;
}

interface Found {
  query: string;
  notes: SearchHit[];
  sessions: Session[];
}

/** Searches notes, tasks, sessions, habits, videos, playlists and pages. */
export function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { notes, tasks } = useApp();
  const { videos, playlists } = useSound();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Found>({ query: '', notes: [], sessions: [] });
  const [habits, setHabits] = useState<Habit[]>([]);
  const [chosen, setChosen] = useState(0);
  const text = query.trim();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    void attempt(async () => setHabits(await window.dusk.listHabits()));
    return () => element?.close();
  }, []);
  useEffect(() => {
    if (!text) return;
    let current = true;
    const id = setTimeout(
      () =>
        void attempt(async () => {
          const [hits, sessions] = await Promise.all([window.dusk.searchNotes(text), window.dusk.searchSessions(text)]);
          if (current) setFound({ query: text, notes: hits, sessions });
        }),
      100,
    );
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [text]);

  const app = useApp.getState();
  const go = (page: (typeof PAGES)[number]['id']) => app.setPage(page);
  const pages: Result[] = PAGES.filter((p) => matches(p.label, text)).map((p) => ({ key: p.id, icon: p.icon, title: p.label, side: p.keys, open: () => go(p.id) }));
  const groups: { title: string; results: Result[] }[] = !text ? [{ title: 'Go to', results: pages }] : [
    {
      title: 'Notes',
      results: found.notes.flatMap((hit) => {
        const note = notes.find((n) => n.id === hit.noteId);
        return note ? [{
          key: `note-${note.id}`,
          icon: NotebookText,
          title: note.topicName,
          detail: <Snippet text={hit.snippet} />,
          side: `${note.subjectName}, ${shortDate(note.date)}`,
          open: () => {
            app.openNoteById(note.id);
            go('notes');
          },
        }] : [];
      }),
    },
    {
      title: 'Tasks',
      results: tasks.filter((t) => matches(t.title, text)).map((t) => ({
        key: `task-${t.id}`,
        icon: ListTodo,
        title: t.title,
        side: t.status === 'done' ? 'Done' : t.due ? `Due ${shortDate(new Date(`${t.due}T00:00`).getTime())}` : undefined,
        open: () => {
          go('tasks');
          app.editTask(t);
        },
      })),
    },
    {
      title: 'Sessions',
      results: found.sessions.map((s) => ({
        key: `session-${s.id}`,
        icon: Clock3,
        title: s.topicName,
        side: `${s.subjectName}, ${shortDate(s.startedAt)}, ${formatDuration(elapsed(s.segments, Date.now()))}`,
        open: () => {
          go('study');
          void app.selectDay(dayKey(s.startedAt));
        },
      })),
    },
    { title: 'Habits', results: habits.filter((h) => matches(h.name, text)).map((h) => ({ key: `habit-${h.id}`, icon: Repeat, title: h.name, open: () => go('habits') })) },
    {
      title: 'Music and videos',
      results: [
        ...videos.filter((v) => matches(v.title, text)).map((v) => ({ key: `video-${v.id}`, icon: VideoIcon, title: v.title, side: 'YouTube', open: () => void useSound.getState().replay(v) })),
        ...playlists.filter((p) => matches(p.title, text)).map((p) => ({ key: `playlist-${p.id}`, icon: ListMusic, title: p.title, side: 'Spotify', open: () => void attempt(() => window.dusk.openSpotify(p.id)) })),
      ],
    },
    { title: 'Go to', results: pages },
  ].map((g) => ({ ...g, results: g.results.slice(0, PER_GROUP) })).filter((g) => g.results.length > 0);

  const all = groups.flatMap((g) => g.results);
  const index = Math.min(chosen, all.length - 1);
  const open = (result: Result) => {
    onClose();
    result.open();
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Search everything"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-[12vh] w-full max-w-xl overflow-hidden rounded-2xl border border-raised bg-card text-text"
    >
      <div className="flex items-center gap-3 border-b border-raised px-5">
        <Search size={18} className="shrink-0 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="search-results"
          aria-activedescendant={all[index] && `result-${all[index].key}`}
          aria-label="Search everything"
          placeholder="Search notes, tasks, sessions and more"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setChosen(0);
          }}
          onKeyDown={(e) => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step && all.length > 0) {
              e.preventDefault();
              const next = (index + step + all.length) % all.length;
              setChosen(next);
              document.getElementById(`result-${all[next]!.key}`)?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter' && all[index] && (found.query === text || !text)) {
              e.preventDefault();
              open(all[index]);
            }
          }}
        />
      </div>
      <div id="search-results" role="listbox" aria-label="Results" className="max-h-[55vh] overflow-y-auto p-2">
        {all.length === 0 && found.query === text && <p className="px-3 py-4 text-muted">Nothing found. Try fewer or shorter words.</p>}
        {groups.map((group) => (
          <div key={group.title} role="group" aria-label={group.title}>
            <p aria-hidden className="px-3 pt-2 pb-1 text-sm text-muted">{group.title}</p>
            {group.results.map((result) => {
              const selected = result === all[index];
              const Icon = result.icon;
              return (
                <div
                  key={result.key}
                  id={`result-${result.key}`}
                  role="option"
                  aria-selected={selected}
                  onClick={() => open(result)}
                  onPointerMove={() => !selected && setChosen(all.indexOf(result))}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 ${selected ? 'bg-bg' : ''}`}
                >
                  <Icon size={17} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{result.title}</span>
                    {result.detail && <span className="line-clamp-1 text-sm text-muted">{result.detail}</span>}
                  </span>
                  {result.side && <span className="digits max-w-[45%] shrink-0 truncate text-sm text-muted">{result.side}</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </dialog>
  );
}
