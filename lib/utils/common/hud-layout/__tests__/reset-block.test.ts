import { describe, expect, it } from 'vitest';

import { createHudLayout } from '@/lib/utils/common/hud-layout';

const block = {
    min: { w: 2, h: 2 },
    max: { w: 16, h: 8 },
    px: { row: { w: 10, h: 10 } },
    audience: 'all' as const,
};

const hud = createHudLayout<'map' | 'note'>({
    blocks: {
        map: {
            ...block,
            zones: ['tl', 'br'],
            default: { z: 'tl', w: 4, h: 4 },
        },
        note: {
            ...block,
            zones: ['tl', 'br'],
            default: { z: 'br', w: 4, h: 4 },
        },
    },
    priority: ['map', 'note'],
});

describe('resetBlock', () => {
    it('gives the default place back when it is free', () => {
        const blocks = { map: { z: 'br' as const, w: 6, h: 6 }, note: null };

        expect(hud.resetBlock(blocks, 'map').map).toEqual({
            z: 'tl',
            w: 4,
            h: 4,
        });
    });

    it('keeps the zone when the default one is taken', () => {
        const blocks = {
            map: { z: 'br' as const, w: 6, h: 6 },
            note: { z: 'tl' as const, w: 4, h: 4 },
        };

        expect(hud.resetBlock(blocks, 'map').map).toEqual({
            z: 'br',
            w: 4,
            h: 4,
        });
    });

    it('changes nothing when the default size does not fit either', () => {
        const blocks = {
            map: { z: 'br' as const, w: 2, h: 2 },
            note: { z: 'tl' as const, w: 32, h: 18 },
        };

        expect(hud.resetBlock(blocks, 'map')).toEqual(blocks);
    });
});
