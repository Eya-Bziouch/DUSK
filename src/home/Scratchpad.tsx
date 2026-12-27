import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { useCallback, useEffect, useState } from 'react';
import { scratchpadExtensions } from '../editor/extensions';
import { SaveLabel } from '../editor/NoteBody';
import { useAutosave } from '../editor/useAutosave';
import { messageOf, useApp } from '../state/app';

/** A single page for quick thoughts, always where you left it. */
export function Scratchpad() {
  const [initial, setInitial] = useState<{ content: string | null } | null>(null);
  useEffect(() => {
    let current = true;
    window.dusk.getScratchpad().then(
      (content) => current && setInitial({ content }),
      (e: unknown) => useApp.getState().notify(messageOf(e), { error: true }),
    );
    return () => {
      current = false;
    };
  }, []);
  return (
    <section aria-label="Scratchpad" className="flex min-h-0 flex-col rounded-3xl bg-card pt-5 pb-3">
      {initial && <Pad content={initial.content} />}
    </section>
  );
}

function Pad({ content }: { content: string | null }) {
  const save = useCallback(async (value: string) => {
    try {
      await window.dusk.saveScratchpad(value);
      return true;
    } catch (e) {
      useApp.getState().notify(`The scratchpad could not be saved: ${messageOf(e)}`, { error: true });
      return false;
    }
  }, []);
  const { status, change } = useAutosave('untouched', save, window.dusk.saveScratchpadNow);
  const editor = useEditor({
    extensions: scratchpadExtensions,
    content: content === null ? '' : JSON.parse(content),
    editorProps: { attributes: { 'aria-label': 'Scratchpad', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => change(JSON.stringify(e.getJSON())),
  });
  const empty = useEditorState({ editor, selector: ({ editor: e }) => e.isEmpty && !e.isActive('taskList') });

  return (
    <>
      <header className="flex items-baseline justify-between px-6">
        <h2 className="font-display text-2xl">Scratchpad</h2>
        <SaveLabel status={status} />
      </header>
      <div
        className="note-body scratchpad relative mt-2 min-h-0 flex-1 cursor-text overflow-y-auto px-6 pb-2"
        onClick={(e) => {
          if (e.target === e.currentTarget) editor.commands.focus('end');
        }}
      >
        {empty && <p aria-hidden className="pointer-events-none absolute right-6 left-6 text-muted">Quick thoughts. Start a line with [ ] and a space for a checkbox.</p>}
        <EditorContent editor={editor} className="h-full" />
      </div>
    </>
  );
}
