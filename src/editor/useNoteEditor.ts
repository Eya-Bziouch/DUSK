import { useEditor, type Editor } from '@tiptap/react';
import { useCallback, useRef, useState } from 'react';
import { NOTE_TEMPLATE } from '../../shared/note';
import type { Note, NoteInput } from '../../shared/types';
import { messageOf, useApp } from '../state/app';
import { extensions } from './extensions';
import { useAutosave } from './useAutosave';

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
  const [noteId, setNoteId] = useState(initial?.id ?? null);
  const editorRef = useRef<Editor | null>(null);
  const save = useCallback(async (input: NoteInput) => {
    try {
      setNoteId((await window.dusk.saveNote(input)).id);
      void useApp.getState().refreshNotes();
      return true;
    } catch (e) {
      useApp.getState().notify(`Your note could not be saved: ${messageOf(e)}`, { error: true });
      return false;
    }
  }, []);
  const { status, change, flush } = useAutosave(initial ? 'saved' : 'untouched', save, window.dusk.saveNoteNow);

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
    onUpdate: ({ editor }) => change({ ...target, content: JSON.stringify(editor.getJSON()) }),
  });

  return { editor, status, noteId, flush };
}
