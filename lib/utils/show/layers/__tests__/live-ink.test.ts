import { describe, expect, it } from 'vitest';

import {
    addChunk,
    expireInk,
    growing,
    strokePoints,
    withoutStored,
} from '../live-ink';

import type { ShowEphemeral } from '@/types/media/show-layers';

const ev = (
    i: number,
    pts: number[],
    over: Partial<Extract<ShowEphemeral, { type: 'ink' }>> = {}
): Extract<ShowEphemeral, { type: 'ink' }> => ({
    type: 'ink',
    slideId: 'slide-12345',
    strokeId: 'stroke1',
    i,
    mode: 'laser',
    color: 'ember',
    width: 'm',
    pts,
    ...over,
});

describe('live-ink', () => {
    it('сортує чанки за i, ігнорує дублікат', () => {
        let s = addChunk([], ev(1, [0.2, 0.2]), 0, false);

        s = addChunk(s, ev(0, [0.1, 0.1]), 5, false);
        s = addChunk(s, ev(1, [0.9, 0.9]), 9, false);

        expect(s).toHaveLength(1);
        expect(s[0].chunks.map((c) => c.i)).toEqual([0, 1]);
        expect(s[0].chunks[1].pts).toEqual([0.2, 0.2]);
    });

    it('laser згасає за 1500 мс, marker за 10 с', () => {
        const laser = addChunk([], ev(0, [0, 0]), 1000, false);

        const marker = addChunk(
            [],
            ev(0, [0, 0], { strokeId: 'stroke2', mode: 'marker' }),
            1000,
            false
        );

        expect(expireInk(laser, 2499)).toHaveLength(1);
        expect(expireInk(laser, 2500)).toHaveLength(0);
        expect(expireInk(marker, 10_999)).toHaveLength(1);
        expect(expireInk(marker, 11_000)).toHaveLength(0);
    });

    it('withoutStored прибирає збережені id', () => {
        const s = addChunk([], ev(0, [0, 0]), 0, false);

        expect(withoutStored(s, new Set(['stroke1']))).toEqual([]);
        expect(withoutStored(s, new Set(['x']))).toHaveLength(1);
    });

    it('strokePoints розтягує останній чанк', () => {
        const s = addChunk([], ev(0, [0, 0, 0.1, 0.1, 0.2, 0.2, 0.3, 0.3]), 100, false);

        expect(strokePoints(s[0], 180, 160)).toEqual([0, 0, 0.1, 0.1]);
        expect(strokePoints(s[0], 100 + 160, 160)).toHaveLength(8);
        expect(strokePoints(s[0], 100, 0)).toHaveLength(8);
        expect(growing(s, 180, 160)).toBe(true);
        expect(growing(s, 300, 160)).toBe(false);
        expect(growing(s, 100, 0)).toBe(false);
    });
});
