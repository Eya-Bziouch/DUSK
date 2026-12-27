import { useEditor, type Editor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NOTE_TEMPLATE } from '../../shared/note';
import type { Note, NoteInput } from '../../shared/types';
import { messageOf, useApp } from '../state/app';
import { extensions } from './extensions';

const AUTOSAVE_MS = 400;

export type SaveStatus = 'untouched' | 'saving' | 'saved' | 'failed';

export async function insertImages(editor: Editor, files: readonly File[], at?: number): Promise<void> {
  for (const file of files) {
    try {
      const src = await window.dusk.saveImage(file.type, new Uint8Array(await file.arrayBuffer()));
      const image = { type: 'image', attrs: { src } };
      if (at === undefined) editor.chain().focus().insertContent(image).run();
      else editor.chain().focus().insertContentAt(at, image).run();
    } catch (e) {
      useApp.getState().notify(messageOf(e), { error: true });
    }
  }
}

const imagesIn = (data: DataTransfer | null) => [...(data?.files ?? [])].filter((f) => f.type.startsWith('image/'));

/** A note editor that saves as you type. Nothing is written until the first change. */
export function useNoteEditor(target: { sessionId: number } | { noteId: number }, initial: Note | null) {
  const notify = useApp((s) => s.notify);
  const [noteId, setNoteId] = useState(initial?.id ?? null);
  const [status, setStatus] = useState<SaveStatus>(initial ? 'saved' : 'untouched');
  const pending = useRef<NoteInput | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editorRef = useRef<Editor | null>(null);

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
      void useApp.getState().refreshNotes();
      return true;
    } catch (e) {
      setStatus('failed');
      notify(`Your note could not be saved: ${messageOf(e)}`, { error: true });
      return false;
    }
  }, [notify]);

  const editor = useEditor({
    extensions,
    content: initial ? JSON.parse(initial.content) : NOTE_TEMPLATE,
    editorProps: {
      attributes: { 'aria-label': 'Note', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (_view, event) => {
        const files = imagesIn(event.clipboardData);
        // Copying from Word or a web page can add a picture of the text; prefer the text itself.
        if (files.length === 0 || event.clipboardData?.types.includes('text/plain')) return false;
        if (editorRef.current) void insertImages(editorRef.current, files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = imagesIn(event.dataTransfer);
        if (files.length === 0) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        if (editorRef.current) void insertImages(editorRef.current, files, at);
        return true;
      },
      handleClick: (_view, _pos, event) => {
        const link = (event.target as Element).closest('a');
        if (!link || !event.ctrlKey) return false;
        window.open(link.href);
        return true;
      },
    },
    onCreate: ({ editor }) => {
      editorRef.current = editor;
      // An empty note is ready to type under its first heading. A written one opens at the top, for reading.
      if (!initial?.preview) editor.commands.focus((editor.state.doc.firstChild?.nodeSize ?? 0) + 1);
    },
    onUpdate: ({ editor }) => {
      pending.current = { ...target, content: JSON.stringify(editor.getJSON()) };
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

  return { editor, status, noteId, flush };
}
