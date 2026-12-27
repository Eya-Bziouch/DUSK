import { Extension } from '@tiptap/core';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { Image } from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { IMAGE_URL } from '../../shared/note';

/** Lets a paragraph be marked as resolved in the "Still unclear" view. */
const Resolved = Extension.create({
  name: 'resolved',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          resolved: {
            default: false,
            keepOnSplit: false,
            parseHTML: (element) => element.hasAttribute('data-resolved'),
            renderHTML: (attributes) => (attributes.resolved ? { 'data-resolved': '' } : {}),
          },
        },
      },
    ];
  },
});

/** Only images stored in the app are kept, so notes never depend on a website. */
const StoredImage = Image.extend({
  parseHTML: () => [{ tag: `img[src^="${IMAGE_URL}"]` }],
});

const textExtensions = [
  StarterKit.configure({ codeBlock: false, link: { openOnClick: false, defaultProtocol: 'https' } }),
  CodeBlockLowlight.configure({ lowlight: createLowlight(common) }),
  TaskList,
  TaskItem.configure({ nested: true }),
];

export const extensions = [...textExtensions, StoredImage, Resolved];

/** The scratchpad is for text only. */
export const scratchpadExtensions = textExtensions;
