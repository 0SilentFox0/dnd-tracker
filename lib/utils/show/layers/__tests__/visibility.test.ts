import { describe, expect, it } from 'vitest';

import {
    layerVisible,
    publicSlideFace,
} from '@/lib/utils/show/layers/visibility';
import type { Slide } from '@/types/show';

const slide: Slide = {
    id: 'slide-0001',
    imageUrl: 'https://x/a.webp',
    layers: [
        {
            id: 'l-auto1',
            type: 'drawing',
            start: 'auto',
            name: 'Notes',
            shapes: [],
        },
        {
            id: 'l-man01',
            type: 'image',
            start: 'manual',
            appear: 'none',
            box: { x: 0, y: 0, w: 0.2, h: 0.2 },
            src: { kind: 'upload', url: 'https://x/secret.webp' },
        },
        {
            id: 'l-ref01',
            type: 'image',
            start: 'auto',
            appear: 'none',
            box: { x: 0, y: 0, w: 0.2, h: 0.2 },
            src: {
                kind: 'content',
                url: 'https://x/c.webp',
                ref: { type: 'unit', id: 'u1' },
            },
        },
    ],
};

describe('layerVisible', () => {
    it('flipping inverts the start state', () => {
        expect(layerVisible({ id: 'a', start: 'auto' })).toBe(true);
        expect(layerVisible({ id: 'a', start: 'manual' })).toBe(false);
        expect(layerVisible({ id: 'a', start: 'manual' }, ['a'])).toBe(true);
        expect(layerVisible({ id: 'a', start: 'auto' }, ['a'])).toBe(false);
    });
});

describe('publicSlideFace', () => {
    it('keeps only visible layers and strips name and ref', () => {
        const json = JSON.stringify(publicSlideFace(slide));

        expect(json).not.toContain('secret.webp');
        expect(json).not.toContain('Notes');
        expect(json).not.toContain('"ref"');
        expect(json).toContain('c.webp');
    });

    it('shows flipped manual layers', () => {
        expect(JSON.stringify(publicSlideFace(slide, ['l-man01']))).toContain(
            'secret.webp'
        );
    });

    it('drops layers entirely when none is visible and passes through no-layer slides', () => {
        const none = publicSlideFace({ ...slide, layers: [slide.layers?.[1] as never] });

        expect(none).not.toHaveProperty('layers');

        const plain: Slide = { id: 'slide-0002', imageUrl: 'https://x/b.webp' };

        expect(publicSlideFace(plain)).toBe(plain);
    });
});
