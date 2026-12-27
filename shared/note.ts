/** The parts of a TipTap document this app relies on. */
export interface DocNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

export const UNCLEAR_HEADING = 'What is still unclear';

export const NOTE_TEMPLATE: DocNode = {
  type: 'doc',
  content: ['What I studied', 'What I learned', UNCLEAR_HEADING, 'Next step'].flatMap((heading) => [
    { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: heading }] },
    { type: 'paragraph' },
  ]),
};

export const IMAGE_URL = 'dusk://image/';

const isTextblock = (n: DocNode) => n.type === 'paragraph' || n.type === 'heading' || n.type === 'codeBlock';

export function plainText(node: DocNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(plainText).join(isTextblock(node) ? '' : '\n');
}

/** The first line the user wrote, skipping headings. */
export function previewOf(doc: DocNode): string {
  const find = (n: DocNode): string => {
    if (n.type === 'heading') return '';
    if (isTextblock(n)) return plainText(n).trim();
    for (const child of n.content ?? []) {
      const text = find(child);
      if (text) return text;
    }
    return '';
  };
  return find(doc).replace(/\s+/g, ' ').slice(0, 160);
}

export interface UnclearEntry {
  /** Child indexes from the document down to the paragraph. */
  path: number[];
  text: string;
  resolved: boolean;
}

/** Every paragraph or list item under the "still unclear" heading. */
export function unclearEntries(doc: DocNode): UnclearEntry[] {
  const entries: UnclearEntry[] = [];
  const collect = (node: DocNode, path: number[], task: DocNode | null) => {
    if (isTextblock(node)) {
      const text = plainText(node).trim();
      if (text) entries.push({ path, text, resolved: Boolean(task ? task.attrs?.checked : node.attrs?.resolved) });
      return;
    }
    node.content?.forEach((child, i) => collect(child, [...path, i], node.type === 'taskItem' ? node : task));
  };

  let level = 0;
  doc.content?.forEach((block, i) => {
    if (block.type === 'heading') {
      const own = Number(block.attrs?.level ?? 1);
      if (plainText(block).trim().toLowerCase() === UNCLEAR_HEADING.toLowerCase()) level = own;
      else if (own <= level) level = 0;
    } else if (level > 0) {
      collect(block, [i], null);
    }
  });
  return entries;
}

/** Marks one entry. Returns null when the note has changed and the entry is no longer there. */
export function setResolved(doc: DocNode, path: readonly number[], text: string, resolved: boolean): DocNode | null {
  const copy = structuredClone(doc);
  let node: DocNode | undefined = copy;
  let task: DocNode | null = null;
  for (const index of path) {
    if (node?.type === 'taskItem') task = node;
    node = node?.content?.[index];
  }
  if (!node || plainText(node).trim() !== text) return null;
  if (task) task.attrs = { ...task.attrs, checked: resolved };
  else node.attrs = { ...node.attrs, resolved };
  return copy;
}
