import type { Editor } from '@tiptap/core';

export const toggleSecret = (e: Editor) =>
    e.chain().focus().toggleMark('secret').run();

export const toggleReadAloud = (e: Editor) =>
    e.chain().focus().toggleWrap('readAloud').run();

export const toggleSay = (e: Editor) =>
    e.isActive('say')
        ? e.chain().focus().setParagraph().run()
        : e.chain().focus().setNode('say').run();
