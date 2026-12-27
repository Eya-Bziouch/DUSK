import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useRef, useState } from 'react';
import { elapsed, formatDuration } from '../../shared/time';
import type { Note, NoteInput, Session } from '../../shared/types';
import { messageOf, useApp } from '../state/app';
import { Button, Dialog, Dot } from './ui';

const AUTOSAVE_MS = 400;

const TEMPLATE = {
  type: 'doc',
  content: ['What I studied', 'What I learned', 'What is still unclear', 'Next step'].flatMap((heading) => [
    { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: heading }] },
    { type: 'paragraph' },
  ]),
};

/** Loads the note first, so the editor never starts from the wrong content. */
export function NoteScreen({ session }: { session: Session }) {
  const [note, setNote] = useState<Note | null | undefined>(undefined);
  useEffect(() => {
    window.dusk.getNoteForSession(session.id).then(setNote, (e: unknown) => {
      useApp.getState().notify(messageOf(e), { error: true });
      void useApp.getState().closeNote();
    });
  }, [session.id]);
  return note === undefined ? null : <NoteEditor session={session} initial={note} />;
}

function NoteEditor({ session, initial }: { session: Session; initial: Note | null }) {
  const { closeNote, deleteNote, notify } = useApp.getState();
  const [noteId, setNoteId] = useState(initial?.id ?? null);
  const [status, setStatus] = useState<'untouched' | 'saving' | 'saved' | 'failed'>(initial ? 'saved' : 'untouched');
  const [confirming, setConfirming] = useState(false);
  const pending = useRef<NoteInput | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timeout.current);
    const input = pending.current;
    if (!input) return true;
    try {
      const saved = await window.dusk.saveNote(input);
      setNoteId(saved.id);
      // Something newer may have been typed while this was saving.
      if (pending.current === input) {
        pending.current = null;
        setStatus('saved');
      }
      return true;
    } catch (e) {
      setStatus('failed');
      notify(`Your note could not be saved: ${messageOf(e)}`, { error: true });
      return false;
    }
  }, [notify]);

  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false } })],
    content: initial ? JSON.parse(initial.content) : TEMPLATE,
    editorProps: { attributes: { 'aria-label': 'Note', role: 'textbox', 'aria-multiline': 'true' } },
    onCreate: ({ editor }) => {
      // Start under the first heading of a new note, or at the end of an existing one.
      const firstParagraph = (editor.state.doc.firstChild?.nodeSize ?? 0) + 1;
      editor.commands.focus(initial ? 'end' : firstParagraph);
    },
    onUpdate: ({ editor }) => {
      pending.current = { sessionId: session.id, content: JSON.stringify(editor.getJSON()), text: editor.getText() };
      setStatus('saving');
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => void flush(), AUTOSAVE_MS);
    },
  });

  useEffect(() => {
    const saveNow = () => {
      if (pending.current) window.dusk.saveNoteNow(pending.current);
    };
    window.addEventListener('beforeunload', saveNow);
    return () => {
      window.removeEventListener('beforeunload', saveNow);
      void flush();
    };
  }, [flush]);

  const done = useCallback(async () => {
    if (await flush()) await closeNote();
  }, [flush, closeNote]);

  const untouched = status === 'untouched';
  const date = new Date(session.startedAt).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div
      className="mx-auto flex h-full w-full max-w-3xl flex-col"
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          void done();
        }
      }}
    >
      <header className="flex items-end justify-between gap-6 pb-5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-muted">
            <Dot color={session.subjectColor} />
            <span className="truncate">{session.subjectName}</span>
          </p>
          <h1 className="font-serif text-4xl break-words select-text">{session.topicName}</h1>
          <p className="digits mt-1 text-sm text-muted">
            {date}, {formatDuration(elapsed(session.segments, session.endedAt ?? session.startedAt))}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span role="status" className={`mr-2 text-sm ${status === 'failed' ? 'text-danger' : 'text-muted'}`}>
            {{ untouched: '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved' }[status]}
          </span>
          {untouched && <Button variant="quiet" onClick={() => void closeNote()}>Skip for now</Button>}
          {noteId !== null && <Button variant="quiet" onClick={() => setConfirming(true)}>Delete note</Button>}
          <Button variant="primary" disabled={untouched} onClick={() => void done()} title="Ctrl+Enter">Save note</Button>
        </div>
      </header>
      <div
        className="note-body min-h-0 flex-1 cursor-text overflow-y-auto rounded-3xl bg-card px-10 py-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) editor?.commands.focus('end');
        }}
      >
        <EditorContent editor={editor} />
      </div>
      {confirming && noteId !== null && (
        <Dialog
          title="Delete this note?"
          onCancel={() => setConfirming(false)}
          actions={
            <>
              <Button variant="quiet" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  void flush().then((ok) => {
                    if (ok) void deleteNote(noteId);
                  });
                }}
              >
                Delete note
              </Button>
            </>
          }
        >
          The session stays in your history, and you can write a new note for it.
        </Dialog>
      )}
    </div>
  );
}
