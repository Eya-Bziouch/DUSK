import { useCallback, useEffect, useState } from 'react';
import { elapsed, formatDuration } from '../../shared/time';
import type { Note, Session } from '../../shared/types';
import { NoteBody, SaveLabel } from '../editor/NoteBody';
import { useNoteEditor } from '../editor/useNoteEditor';
import { longDate } from '../lib/dates';
import { messageOf, useApp } from '../state/app';
import { DeleteNoteDialog } from './DeleteNoteDialog';
import { Button } from './ui';
import { SubjectMark } from '../decor/Sticker';

/** The note step after Stop. Loads the note first, so the editor never starts from the wrong content. */
export function NoteScreen({ session }: { session: Session }) {
  const [note, setNote] = useState<Note | null | undefined>(undefined);
  useEffect(() => {
    window.dusk.getNoteForSession(session.id).then(setNote, (e: unknown) => {
      useApp.getState().notify(messageOf(e), { error: true });
      void useApp.getState().closeNote();
    });
  }, [session.id]);
  return note === undefined ? null : <SessionNote session={session} initial={note} />;
}

function SessionNote({ session, initial }: { session: Session; initial: Note | null }) {
  const { closeNote } = useApp.getState();
  const { editor, status, noteId, flush } = useNoteEditor({ sessionId: session.id }, initial);
  const [confirming, setConfirming] = useState(false);
  const done = useCallback(async () => {
    if (await flush()) await closeNote();
  }, [flush, closeNote]);
  const untouched = status === 'untouched';

  return (
    <div
      className="mx-auto flex h-full w-full max-w-3xl flex-col"
      onKeyDownCapture={(e) => {
        if (e.ctrlKey && e.key === 'Enter' && !untouched) {
          e.preventDefault();
          e.stopPropagation();
          void done();
        }
      }}
    >
      <header className="flex items-end justify-between gap-6 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-muted">
            <SubjectMark id={session.subjectId} color={session.subjectColor} />
            <span className="truncate">{session.subjectName}</span>
          </p>
          <h1 className="font-display text-4xl break-words select-text">{session.topicName}</h1>
          <p className="digits mt-1 text-sm text-muted">
            {longDate(session.startedAt)}, {formatDuration(elapsed(session.segments, session.endedAt ?? session.startedAt))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SaveLabel status={status} />
          {untouched && <Button variant="quiet" onClick={() => void closeNote()}>Skip for now</Button>}
          {noteId !== null && <Button variant="quiet" onClick={() => setConfirming(true)}>Delete note</Button>}
          <Button variant="primary" disabled={untouched} onClick={() => void done()} title="Ctrl+Enter">Save note</Button>
        </div>
      </header>
      <NoteBody editor={editor} />
      {confirming && noteId !== null && (
        <DeleteNoteDialog noteId={noteId} hasSession flush={flush} onCancel={() => setConfirming(false)} />
      )}
    </div>
  );
}
