import { describe, expect, it } from 'vitest';

import { appendCopies } from '../copy-slides';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';
import type { Slide } from '@/types/media/show';

const img = (n: number, extra: Partial<Slide> = {}): Slide => ({
    id: `slide-${String(n).padStart(4, '0')}`,
    imageUrl: `https://x/${n}.webp`,
    title: `t${n}`,
    ...extra,
});

describe('appendCopies', () => {
    it('copies in source order with fresh ids and equal content', () => {
        const source = [img(1, { notes: 'n' }), img(2), img(3)];

        const r = appendCopies([img(9)], source, ['slide-0003', 'slide-0001']);

        if (!r.ok) throw new Error('expected ok');

        expect(r.slides).toHaveLength(3);
        expect(r.slides.slice(1).map((s) => s.title)).toEqual(['t1', 't3']);
        expect(r.slides[1].notes).toBe('n');
        expect(r.slides[1].id).not.toBe('slide-0001');
    });

    it('ignores unknown ids and fails when none match', () => {
        const ok = appendCopies([], [img(1)], ['slide-0001', 'slide-9999']);

        expect(ok.ok && ok.slides).toHaveLength(1);
        expect(appendCopies([], [img(1)], ['slide-9999'])).toEqual({
            ok: false,
            message: API_ERRORS.SLIDE_NOT_FOUND,
        });
    });

    it('fails over the slide limit', () => {
        const target = Array.from({ length: MAX_SLIDES_PER_DECK - 1 }, (_, i) =>
            img(i)
        );

        const r = appendCopies(
            target,
            [img(1000), img(1001)],
            ['slide-1000', 'slide-1001']
        );

        expect(r).toEqual({ ok: false, message: API_ERRORS.DECK_SLIDES_LIMIT });
    });

    it('fails over the byte limit', () => {
        const big = img(1, { notes: 'x'.repeat(10) });

        const target = [{ ...img(2), caption: 'y'.repeat(3 * 1024 * 1024) }];

        expect(appendCopies(target, [big], [big.id])).toEqual({
            ok: false,
            message: 'show.validation.deckTooLarge',
        });
    });

    it('gives copied layers and shapes new ids', () => {
        const layered = img(1, {
            layers: [
                {
                    id: 'layer-a1',
                    type: 'drawing',
                    start: 'auto',
                    shapes: [
                        {
                            id: 'shape-1',
                            kind: 'rect',
                            color: 'gold',
                            width: 'm',
                            box: { x: 0, y: 0, w: 0.1, h: 0.1 },
                        },
                    ],
                },
            ],
        });

        const r = appendCopies([], [layered], [layered.id]);

        if (!r.ok) throw new Error('expected ok');

        const layer = r.slides[0].layers?.[0];

        expect(layer?.id).not.toBe('layer-a1');
        expect(layer?.type === 'drawing' && layer.shapes[0].id).not.toBe(
            'shape-1'
        );
        expect(layer?.type === 'drawing' && layer.shapes[0].kind).toBe('rect');
    });
});
