import { describe, expect, it } from 'vitest';

import { richDocImageSrcs } from '../rich-doc-images';

import type { RichDoc } from '@/types/campaign/scenario';

describe('richDocImageSrcs', () => {
    it('collects nested image sources and skips non-images', () => {
        const doc = {
            type: 'doc',
            content: [
                { type: 'image', attrs: { src: 'a' } },
                {
                    type: 'paragraph',
                    content: [
                        { type: 'text', text: 'x' },
                        { type: 'image', attrs: { src: 'b' } },
                        { type: 'image', attrs: {} },
                    ],
                },
            ],
        } as RichDoc;

        expect(richDocImageSrcs(doc)).toEqual(['a', 'b']);
        expect(richDocImageSrcs({ type: 'doc', content: [] })).toEqual([]);
    });
});
