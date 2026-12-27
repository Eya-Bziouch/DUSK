import { EditorContent, useEditorState, type Editor } from '@tiptap/react';
import { Bold, Code, Heading3, ImagePlus, Italic, Link2, List, ListChecks, ListOrdered, SquareCode } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, inputClass } from '../components/ui';
import type { SaveStatus } from './useAutosave';
import { insertImages } from './useNoteEditor';

export function NoteBody({ editor, className = '' }: { editor: Editor | null; className?: string }) {
  return (
    <div className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl bg-card ${className}`}>
      {editor && <Toolbar editor={editor} />}
      <div
        className="note-body min-h-0 flex-1 cursor-text overflow-y-auto px-10 pt-4 pb-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) editor?.commands.focus('end');
        }}
      >
        <EditorContent editor={editor} className="h-full" />
      </div>
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const file = useRef<HTMLInputElement>(null);
  const [linking, setLinking] = useState(false);
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      focused: e.isFocused,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      code: e.isActive('code'),
      heading: e.isActive('heading', { level: 3 }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      block: e.isActive('codeBlock'),
      link: e.isActive('link'),
      language: e.getAttributes('codeBlock').language as string | null | undefined,
    }),
  });
  const run = () => editor.chain().focus();
  const tools = [
    { label: 'Bold (Ctrl+B)', icon: Bold, on: active.bold, act: () => run().toggleBold().run() },
    { label: 'Italic (Ctrl+I)', icon: Italic, on: active.italic, act: () => run().toggleItalic().run() },
    { label: 'Inline code (Ctrl+E)', icon: Code, on: active.code, act: () => run().toggleCode().run() },
    { label: 'Heading (### and space)', icon: Heading3, on: active.heading, act: () => run().toggleHeading({ level: 3 }).run() },
    { label: 'Bullet list (- and space)', icon: List, on: active.bullet, act: () => run().toggleBulletList().run() },
    { label: 'Numbered list (1. and space)', icon: ListOrdered, on: active.ordered, act: () => run().toggleOrderedList().run() },
    { label: 'Checklist ([ ] and space)', icon: ListChecks, on: active.task, act: () => run().toggleTaskList().run() },
    { label: 'Code block (``` and Enter)', icon: SquareCode, on: active.block, act: () => run().toggleCodeBlock().run() },
    { label: 'Link', icon: Link2, on: active.link, act: () => setLinking(!linking) },
    { label: 'Image (or paste one)', icon: ImagePlus, on: false, act: () => file.current?.click() },
  ];

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-raised px-6 py-2">
      {tools.map(({ label, icon: Icon, on, act }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          aria-pressed={on && active.focused}
          onMouseDown={(e) => e.preventDefault()}
          onClick={act}
          className={`grid size-9 place-items-center rounded-lg transition ${on && active.focused ? 'bg-selected text-on-selected' : 'text-muted hover:bg-raised hover:text-text'}`}
        >
          <Icon size={17} />
        </button>
      ))}
      {active.block && (
        <select
          aria-label="Code language"
          value={active.language ?? ''}
          onChange={(e) => editor.chain().focus().updateAttributes('codeBlock', { language: e.target.value || null }).run()}
          className="ml-2 h-9 rounded-lg border border-raised bg-bg px-2 text-sm"
        >
          <option value="">Detect language</option>
          {/* A language typed after ``` may not be in the list. */}
          {active.language && !LANGUAGES.includes(active.language) && <option>{active.language}</option>}
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </select>
      )}
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        onChange={(e) => {
          void insertImages(editor, [...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {linking && <LinkForm editor={editor} onDone={() => setLinking(false)} />}
    </div>
  );
}

const LANGUAGES = ['bash', 'c', 'cpp', 'csharp', 'css', 'go', 'java', 'javascript', 'json', 'kotlin', 'php', 'python', 'rust', 'sql', 'typescript', 'xml', 'yaml'];

function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [url, setUrl] = useState(String(editor.getAttributes('link').href ?? ''));
  const [error, setError] = useState('');
  const apply = () => {
    const typed = url.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!typed) {
      chain.unsetLink().run();
      return onDone();
    }
    const href = /^(https?:|mailto:)/i.test(typed) ? typed : `https://${typed}`;
    if (!URL.canParse(href)) return setError('This address is not valid.');
    if (editor.state.selection.empty && !editor.isActive('link')) {
      chain.insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    onDone();
  };
  return (
    <form
      className="flex w-full items-center gap-2 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onDone();
      }}
    >
      <input autoFocus aria-label="Link address" className={`${inputClass} h-9`} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
      {error && <span role="alert" className="shrink-0 text-sm text-danger">{error}</span>}
      <Button type="submit" className="h-9">{url.trim() ? 'Set link' : 'Remove link'}</Button>
    </form>
  );
}

const LABELS: Record<SaveStatus, string> = { untouched: '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved' };

export function SaveLabel({ status }: { status: SaveStatus }) {
  return (
    <span role="status" className={`text-sm ${status === 'failed' ? 'text-danger' : 'text-muted'}`}>
      {LABELS[status]}
    </span>
  );
}
