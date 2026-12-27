import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { toMarkdown } from '../shared/markdown';
import { IMAGE_URL, type DocNode } from '../shared/note';
import { dayKey, formatDuration } from '../shared/time';
import type { Note } from '../shared/types';

export interface StoredImage {
  mime: string;
  data: Uint8Array;
}

export interface ExportFile {
  path: string;
  data: string | Uint8Array;
}

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/** Makes a name Windows accepts as a file or folder. */
export function safeName(name: string): string {
  const clean = name
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .slice(0, 80)
    .replace(/[. ]+$/, '')
    .trim();
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? `_${clean}` : clean;
}

/**
 * Plans the files for some notes. Names are worked out from all notes, so a note keeps its file
 * name whether it is exported alone or with the rest.
 */
export function planExport(
  all: readonly Note[],
  wanted: (note: Note) => boolean,
  image: (id: string) => StoredImage | null,
): ExportFile[] {
  const files = new Map<string, ExportFile>();
  const taken = new Set<string>();
  for (const note of [...all].sort((a, b) => a.id - b.id)) {
    const folder = safeName(note.subjectName);
    const base = `${folder}/${dayKey(note.date)} ${safeName(note.topicName)}`;
    let path = `${base}.md`;
    for (let n = 2; taken.has(path.toLowerCase()); n++) path = `${base} (${n}).md`;
    taken.add(path.toLowerCase());
    if (!wanted(note)) continue;

    const body = toMarkdown(JSON.parse(note.content) as DocNode, (src) => {
      const id = src.startsWith(IMAGE_URL) ? src.slice(IMAGE_URL.length) : '';
      const stored = id ? image(id) : null;
      if (!stored) return src;
      const name = `images/${id.slice(0, 16)}.${EXTENSIONS[stored.mime] ?? 'png'}`;
      files.set(`${folder}/${name}`.toLowerCase(), { path: `${folder}/${name}`, data: stored.data });
      return name;
    });
    files.set(path.toLowerCase(), { path, data: `${frontMatter(note)}\n# ${note.topicName}\n\n${body}` });
  }
  return [...files.values()];
}

function frontMatter(note: Note): string {
  const lines = [
    `subject: ${JSON.stringify(note.subjectName)}`,
    `topic: ${JSON.stringify(note.topicName)}`,
    `date: ${dayKey(note.date)}`,
  ];
  if (note.durationMs !== null) lines.push(`duration: ${formatDuration(note.durationMs)}`);
  if (note.tags.length) lines.push(`tags: [${note.tags.map((t) => JSON.stringify(t)).join(', ')}]`);
  return `---\n${lines.join('\n')}\n---\n`;
}

/** Files that exist with different content and would be replaced. */
export function conflicts(folder: string, files: readonly ExportFile[]): ExportFile[] {
  return files.filter((f) => {
    try {
      return !readFileSync(join(folder, f.path)).equals(Buffer.from(f.data as string));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
      throw e;
    }
  });
}

export function writeExport(folder: string, files: readonly ExportFile[]): void {
  for (const f of files) {
    const target = join(folder, f.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, f.data);
  }
}
