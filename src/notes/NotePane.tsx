import { Download, Pin, PinOff, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration } from '../../shared/time';
import type { Note } from '../../shared/types';
import { DeleteNoteDialog } from '../components/DeleteNoteDialog';
import { IconButton } from '../components/ui';
import { NoteBody, SaveLabel } from '../editor/NoteBody';
import { useNoteEditor } from '../editor/useNoteEditor';
import { longDate } from '../lib/dates';
import { messageOf, useApp } from '../state/app';
import { SubjectMark } from '../decor/Sticker';

export function NotePane({ noteId }: { noteId: number }) {
  const [note, setNote] = useState<Note | null>(null);
  useEffect(() => {
    window.dusk.getNote(noteId).then(setNote, (e: unknown) => {
      useApp.getState().notify(messageOf(e), { error: true });
      useApp.getState().openNoteById(null);
    });
  }, [noteId]);
  return note && <OpenNote initial={note} />;
}

function OpenNote({ initial }: { initial: Note }) {
  // The list has the live pin, tags and names; `initial` only provides the text.
  const note = useApp((s) => s.notes.find((n) => n.id === initial.id)) ?? initial;
  const { setPinned, exportNotes } = useApp.getState();
  const { editor, status, flush } = useNoteEditor({ noteId: initial.id }, initial);
  const [confirming, setConfirming] = useState(false);

  return (
    <article className="flex h-full min-w-0 flex-col">
      <header className="flex items-start justify-between gap-4 px-1 pb-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-muted">
            <SubjectMark id={note.subjectId} color={note.subjectColor} />
            <span className="truncate">{note.subjectName}</span>
          </p>
          <h1 className="font-display text-3xl break-words select-text">{note.topicName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
            <span className="digits">
              {longDate(note.date)}{note.durationMs === null ? '' : `, ${formatDuration(note.durationMs)}`}
            </span>
            <Tags noteId={note.id} tags={note.tags} />
          </div>
        </div>
        <div className="flex items-center gap-1">
          <span className="mr-1"><SaveLabel status={status} /></span>
          <IconButton label={note.pinned ? 'Unpin note' : 'Pin note'} onClick={() => void setPinned(note.id, !note.pinned)}>
            {note.pinned ? <PinOff size={17} /> : <Pin size={17} />}
          </IconButton>
          <IconButton
            label="Export note to Markdown"
            onClick={() => void flush().then((ok) => (ok ? exportNotes({ kind: 'note', id: note.id }) : undefined))}
          >
            <Download size={17} />
          </IconButton>
          <IconButton label="Delete note" onClick={() => setConfirming(true)}><Trash2 size={17} /></IconButton>
        </div>
      </header>
      <NoteBody editor={editor} />
      {confirming && (
        <DeleteNoteDialog noteId={note.id} hasSession={note.sessionId !== null} flush={flush} onCancel={() => setConfirming(false)} />
      )}
    </article>
  );
}

function Tags({ noteId, tags }: { noteId: number; tags: string[] }) {
  const setTags = useApp((s) => s.setTags);
  const known = useApp((s) => s.notes).flatMap((n) => n.tags);
  const [text, setText] = useState('');
  const add = () => {
    if (text.trim()) void setTags(noteId, [...tags, ...text.split(',')]);
    setText('');
  };
  return (
    <>
      {tags.map((t) => (
        <span key={t} className="flex h-7 items-center gap-0.5 rounded-lg bg-raised pl-2.5 text-text">
          {t}
          <button type="button" aria-label={`Remove tag ${t}`} className="grid size-7 place-items-center rounded-lg" onClick={() => void setTags(noteId, tags.filter((x) => x !== t))}>
            <X size={13} />
          </button>
        </span>
      ))}
      <input
        aria-label="Add a tag"
        placeholder="Add a tag"
        list="known-tags"
        maxLength={40}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          }
        }}
        className="h-7 w-28 rounded-lg bg-transparent px-1.5 text-text placeholder:text-muted hover:bg-raised"
      />
      <datalist id="known-tags">
        {[...new Set(known)].filter((t) => !tags.includes(t)).map((t) => <option key={t} value={t} />)}
      </datalist>
    </>
  );
}
