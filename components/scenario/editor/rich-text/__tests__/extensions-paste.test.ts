// @vitest-environment happy-dom
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';

import { buildExtensions } from '@/components/scenario/editor/rich-text/extensions';
import type { RichNode } from '@/types/campaign/scenario';

let editor: Editor | null = null;

afterEach(() => editor?.destroy());

const text = (t: string): RichNode[] => [{ type: 'text', text: t }];

const paragraph: RichNode = { type: 'paragraph', content: text('p') };

// cut and paste go through the editor's own HTML, so whatever it does not parse back is lost
const roundTrip = (block: RichNode) => {
    editor = new Editor({
        element: document.createElement('div'),
        extensions: buildExtensions(async () => []),
        content: { type: 'doc', content: [block] },
    });

    const before = editor.getJSON().content?.[0];

    editor.commands.setContent(editor.getHTML());

    return { before, after: editor.getJSON().content?.[0] };
};

describe('copy and paste inside the editor', () => {
    it.each<[string, RichNode]>([
        ['say', { type: 'say', content: text('«так»') }],
        ['read aloud', { type: 'readAloud', content: [paragraph] }],
        [
            'callout',
            {
                type: 'callout',
                attrs: { kind: 'choice', tag: 'Choice' },
                content: [paragraph],
            },
        ],
        [
            'callout without a tag',
            {
                type: 'callout',
                attrs: { kind: 'event', tag: '' },
                content: [paragraph],
            },
        ],
        [
            'page image without a media id',
            {
                type: 'image',
                attrs: {
                    src: '/images/a.webp',
                    alt: 'A',
                    caption: 'C',
                    mediaId: null,
                },
            },
        ],
        [
            'scenario image',
            { type: 'image', attrs: { mediaId: 'a'.repeat(24) } },
        ],
        [
            'tokens, secret and mention',
            {
                type: 'paragraph',
                content: [
                    { type: 'token', attrs: { color: 'red' } },
                    { type: 'text', text: 's', marks: [{ type: 'secret' }] },
                    {
                        type: 'mention',
                        attrs: { type: 'unit', id: 'u1', label: 'Imp' },
                    },
                ],
            },
        ],
    ])('keeps a %s', (_name, block) => {
        const { before, after } = roundTrip(block);

        expect(after).toEqual(before);
    });
});
