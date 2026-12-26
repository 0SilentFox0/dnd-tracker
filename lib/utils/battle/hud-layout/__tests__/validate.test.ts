import { describe, expect, it } from 'vitest';

import { HUD_DEFAULT_BLOCKS, HUD_PRESETS } from '@/lib/constants/battle/hud';
import { layoutIssues, orderTiles } from '@/lib/utils/battle/hud-layout';

describe('layoutIssues', () => {
    it('accepts the defaults and the presets', () => {
        for (const blocks of [
            HUD_DEFAULT_BLOCKS,
            HUD_PRESETS.moreMap,
            HUD_PRESETS.video,
        ])
            expect(layoutIssues(blocks)).toEqual([]);
    });

    it.each([
        ['zone', { log: { z: 'tl', w: 6, h: 8 } }, 'blocks.log'],
        ['size', { log: { z: 'ri', w: 1, h: 8 } }, 'blocks.log'],
        ['required', { dock: null }, 'blocks.dock'],
        [
            'overlap',
            { dm: { z: 'r1', w: 7, h: 12 }, log: { z: 'r1', w: 6, h: 8 } },
            'blocks.log',
        ],
    ] as const)('reports %s', (code, blocks, path) => {
        expect(layoutIssues(blocks)).toEqual([{ path, code }]);
    });
});

describe('orderTiles', () => {
    const tiles = ['attack', 'magic', 'gate', 'bonus'].map((id) => ({ id }));

    it('returns the same array without an order', () => {
        expect(orderTiles(tiles)).toBe(tiles);
        expect(orderTiles(tiles, [])).toBe(tiles);
    });

    it('puts ordered tiles first and leaves the rest as they were', () => {
        expect(
            orderTiles(tiles, ['bonus', 'nope', 'magic']).map((t) => t.id)
        ).toEqual(['bonus', 'magic', 'attack', 'gate']);
    });
});
