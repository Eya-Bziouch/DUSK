import type { NoteSummary, SearchHit } from '../../shared/types';
import { SEARCH_MARK } from '../../shared/types';
import { shortDate } from '../lib/dates';
import { SubjectMark } from '../decor/Sticker';

export function Snippet({ text }: { text: string }) {
  return text.split(SEARCH_MARK.start).map((part, i) => {
    const [hit, rest] = i === 0 ? ['', part] : (part.split(SEARCH_MARK.end) as [string, string]);
    return (
      <span key={i}>
        {hit && <mark className="rounded-sm bg-raised px-0.5 text-text">{hit}</mark>}
        {rest}
      </span>
    );
  });
}

interface Props {
  hits: SearchHit[];
  notes: NoteSummary[];
  openId: number | null;
  onOpen: (id: number) => void;
}

export function SearchResults({ hits, notes, openId, onOpen }: Props) {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const found = hits.flatMap((hit) => {
    const note = byId.get(hit.noteId);
    return note ? [{ hit, note }] : [];
  });
  if (found.length === 0) return <p className="px-2 text-muted">No notes match. Try fewer or shorter words.</p>;
  return (
    <ul className="grid grid-cols-1 gap-1">
      {found.map(({ hit, note }) => (
        <li key={note.id}>
          <button
            type="button"
            aria-current={note.id === openId || undefined}
            onClick={() => onOpen(note.id)}
            className={`w-full rounded-xl px-3 py-2 text-left transition ${note.id === openId ? 'bg-bg' : 'hover:bg-bg'}`}
          >
            <span className="flex items-center gap-2">
              <SubjectMark id={note.subjectId} color={note.subjectColor} />
              <span className="truncate font-medium">{note.topicName}</span>
              <span className="digits ml-auto shrink-0 text-sm text-muted">{shortDate(note.date)}</span>
            </span>
            <span className="mt-0.5 line-clamp-2 text-sm text-muted"><Snippet text={hit.snippet} /></span>
          </button>
        </li>
      ))}
    </ul>
  );
}
