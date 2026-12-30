import { describe, expect, it } from 'vitest';

import { loreVisibility } from '../lore-visibility';

import type { RichDoc, RichNode } from '@/types/campaign/scenario';

const text = (value: string, secret = false): RichNode => ({
    type: 'paragraph',
    content: [
        {
            type: 'text',
            text: value,
            ...(secret && { marks: [{ type: 'secret' }] }),
        },
    ],
});

const doc = (...content: RichNode[]): RichDoc => ({ type: 'doc', content });

describe('loreVisibility', () => {
    it.each([
        ['empty', doc()],
        ['secretOnly', doc(text('hidden', true))],
        ['mixed', doc(text('seen'), text('hidden', true))],
        ['open', doc(text('seen'))],
    ] as const)('tells a chapter that is %s', (expected, chapter) => {
        expect(loreVisibility(chapter)).toBe(expected);
    });
});
