import type { DocNode } from './note';

/** Escapes characters that Markdown would otherwise treat as formatting. */
function escape(text: string): string {
  return text.replace(/([\\`*_[\]<>~])/g, '\\$1');
}

const escapeLineStart = (line: string) => line.replace(/^(\s*)(#{1,6}\s|[-+]\s|\d+[.)]\s)/, (_m, s: string, t: string) =>
  /^\d/.test(t) ? `${s}${t.replace(/([.)])/, '\\$1')}` : `${s}\\${t}`,
);

function inlineCode(text: string): string {
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(longest + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

function inline(nodes: readonly DocNode[] = []): string {
  return nodes
    .map((n) => {
      if (n.type === 'hardBreak') return '\\\n';
      const text = n.text ?? '';
      const has = (type: string) => n.marks?.some((m) => m.type === type);
      // Markers must touch the words, so spaces move outside them.
      const [, before = '', core = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? [];
      if (!core) return text;
      let out = has('code') ? inlineCode(core) : escape(core);
      if (has('bold')) out = `**${out}**`;
      if (has('italic')) out = `*${out}*`;
      if (has('strike')) out = `~~${out}~~`;
      if (has('underline')) out = `<u>${out}</u>`;
      const href = n.marks?.find((m) => m.type === 'link')?.attrs?.href;
      if (typeof href === 'string') out = `[${out}](<${href.replace(/[<>\n]/g, encodeURIComponent)}>)`;
      return before + out + after;
    })
    .join('');
}

const indent = (text: string, by: string) => text.replace(/\n(?!\n|$)/g, `\n${by}`);

/** Converts a note to Markdown. `imagePath` says where each image was exported. */
export function toMarkdown(doc: DocNode, imagePath: (src: string) => string): string {
  const list = (node: DocNode, marker: (item: DocNode, index: number) => string) =>
    (node.content ?? [])
      .map((item, i) => {
        const m = marker(item, i);
        return m + indent(blocks(item.content, '\n'), ' '.repeat(m.startsWith('- ') ? 2 : m.length));
      })
      .join('\n');

  const block = (node: DocNode): string => {
    switch (node.type) {
      case 'heading':
        return `${'#'.repeat(Math.min(6, Number(node.attrs?.level ?? 1)))} ${inline(node.content)}`;
      case 'paragraph': {
        const text = inline(node.content).split('\n').map(escapeLineStart).join('\n');
        return node.attrs?.resolved && text.trim() ? `~~${text}~~` : text;
      }
      case 'codeBlock': {
        const code = node.content?.map((c) => c.text ?? '').join('') ?? '';
        const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)));
        return `${fence}${String(node.attrs?.language ?? '')}\n${code}\n${fence}`;
      }
      case 'blockquote':
        return blocks(node.content).split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
      case 'bulletList':
        return list(node, () => '- ');
      case 'orderedList':
        return list(node, (_item, i) => `${Number(node.attrs?.start ?? 1) + i}. `);
      case 'taskList':
        return list(node, (item) => `- [${item.attrs?.checked ? 'x' : ' '}] `);
      case 'image':
        return `![${escape(String(node.attrs?.alt ?? ''))}](${imagePath(String(node.attrs?.src ?? ''))})`;
      case 'horizontalRule':
        return '---';
      default:
        return blocks(node.content);
    }
  };

  const blocks = (nodes: readonly DocNode[] = [], between = '\n\n'): string =>
    nodes.map(block).filter((b, i) => b !== '' || (between === '\n' && i === 0)).join(between);

  return `${blocks(doc.content)}\n`;
}
