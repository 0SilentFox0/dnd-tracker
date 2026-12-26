import { describe, expect, it } from 'vitest';

import { sameSlideContent } from '../same-slide';

import type { Slide } from '@/types/media/show';

const base: Slide = { id: 'slide-0001', imageUrl: 'https://x/a.webp' };

describe('sameSlideContent', () => {
    it('is false for null and true for equal clones', () => {
        expect(sameSlideContent(null, base)).toBe(false);
        expect(
            sameSlideContent(
                { ...base, focus: { x: 0.1, y: 0.2 }, captionStyle: { pos: 'top' } },
                { ...base, focus: { x: 0.1, y: 0.2 }, captionStyle: { pos: 'top' } }
            )
        ).toBe(true);
    });

    it.each<[string, Partial<Slide>]>([
        ['notes', { notes: 'n' }],
        ['hidden', { hidden: true }],
        ['fit', { fit: 'cover' }],
        ['focus', { focus: { x: 0, y: 1 } }],
        ['kenBurns', { kenBurns: 'in' }],
        ['captionStyle', { captionStyle: { scrim: false } }],
        [
            'layers',
            {
                layers: [
                    { id: 'layer-a1', type: 'drawing', start: 'auto', shapes: [] },
                ],
            },
        ],
    ])('detects a %s difference', (_name, patch) => {
        expect(sameSlideContent(base, { ...base, ...patch })).toBe(false);
    });
});

describe('sameSlideContent layers', () => {
    it('equal deep clones are the same', () => {
        const layers: Slide['layers'] = [
            { id: 'layer-a1', type: 'drawing', start: 'auto', shapes: [] },
        ];

        expect(
            sameSlideContent({ ...base, layers }, { ...base, layers: structuredClone(layers) })
        ).toBe(true);
    });
});
