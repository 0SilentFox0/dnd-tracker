import { describe, expect, it } from 'vitest';

import { createHudLayout } from '@/lib/utils/common/hud-layout';

const hud = createHudLayout<'map' | 'note'>({
    blocks: {
        map: {
            zones: ['tl', 'br'],
            min: { w: 2, h: 2 },
            max: { w: 8, h: 8 },
            default: { z: 'tl', w: 4, h: 4 },
            px: { row: { w: 10, h: 10 } },
            audience: 'all',
            required: true,
        },
        note: {
            zones: ['br', 'tl'],
            min: { w: 2, h: 2 },
            max: { w: 8, h: 8 },
            default: { z: 'br', w: 4, h: 4 },
            px: { row: { w: 10, h: 10 } },
            audience: 'dm',
            defaultOff: true,
        },
    },
    priority: ['map', 'note'],
});

const box = { w: 1000, h: 600 };

describe('createHudLayout', () => {
    it('keeps an off-by-default block out of the defaults', () => {
        expect(hud.defaults).toEqual({
            map: { z: 'tl', w: 4, h: 4 },
            note: null,
        });
    });

    it('resolves, moves and reads over its own registry', () => {
        const blocks = {
            ...hud.defaults,
            note: hud.registry.blocks.note.default,
        };

        expect(
            Object.keys(hud.resolveHud(blocks, 'dm', box)?.placed ?? {})
        ).toEqual(['map', 'note']);
        expect(
            Object.keys(hud.resolveHud(blocks, 'player', box)?.placed ?? {})
        ).toEqual(['map']);
        expect(hud.planMove(blocks, 'map', 'br')).toEqual({
            blocks: {
                map: { z: 'br', w: 4, h: 4 },
                note: { z: 'tl', w: 4, h: 4 },
            },
            swap: 'note',
        });
        expect(hud.readBlocks({ note: { z: 'tl' } })).toEqual({
            map: { z: 'br', w: 4, h: 4 },
            note: { z: 'tl', w: 4, h: 4 },
        });
    });
});
