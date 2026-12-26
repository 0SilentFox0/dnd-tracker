import { describe, expect, it } from 'vitest';

import {
    planMove,
    resizeBlock,
    toggleBlock,
} from '@/lib/utils/battle/hud-layout';

describe('planMove', () => {
    it('moves into a free zone', () => {
        expect(
            planMove({ dock: { z: 'br', w: 11, h: 3 } }, 'dock', 'bl')
        ).toEqual({ blocks: { dock: { z: 'bl', w: 11, h: 3 } } });
    });

    it('swaps with the only block in the way', () => {
        const blocks = {
            dock: { z: 'br' as const, w: 11, h: 3 },
            call: { z: 'bl' as const, w: 2, h: 2 },
        };

        expect(planMove(blocks, 'dock', 'bl')).toEqual({
            blocks: {
                dock: { z: 'bl', w: 11, h: 3 },
                call: { z: 'br', w: 2, h: 2 },
            },
            swap: 'call',
        });
    });

    it('refuses when the other block cannot take the old zone', () => {
        const blocks = {
            tools: { z: 'tl2' as const, w: 3, h: 1 },
            dm: { z: 'r1' as const, w: 7, h: 12 },
        };

        expect(planMove(blocks, 'tools', 'r1')).toBeNull();
    });

    it('refuses when two blocks are in the way', () => {
        const blocks = {
            dock: { z: 'br' as const, w: 11, h: 3 },
            hero: { z: 'bl' as const, w: 14, h: 4 },
            call: { z: 'bl2' as const, w: 6, h: 2 },
        };

        expect(planMove(blocks, 'dock', 'bl')).toBeNull();
    });

    it('refuses a foreign zone and a block that is off', () => {
        expect(
            planMove({ dock: { z: 'br', w: 11, h: 3 } }, 'dock', 'tl')
        ).toBeNull();
        expect(planMove({ log: null }, 'log', 'ri')).toBeNull();
    });
});

describe('resizeBlock', () => {
    const blocks = {
        topbar: { z: 'tl' as const, w: 5, h: 2 },
        initiative: { z: 'tc' as const, w: 10, h: 2 },
    };

    it('stops at a neighbour', () => {
        const next = resizeBlock(blocks, 'topbar', { w: 9, h: 2 });

        expect(next.topbar).toEqual({ z: 'tl', w: 9, h: 2 });

        const wide = resizeBlock(
            { ...blocks, initiative: { z: 'tc', w: 18, h: 2 } },
            'topbar',
            { w: 9, h: 2 }
        );

        expect(wide.topbar).toEqual({ z: 'tl', w: 7, h: 2 });
    });

    it('keeps the block limits', () => {
        expect(resizeBlock(blocks, 'topbar', { w: 40, h: 0 }).topbar).toEqual({
            z: 'tl',
            w: 9,
            h: 1,
        });
    });
});

describe('toggleBlock', () => {
    it('does not switch off a required block', () => {
        expect(
            toggleBlock({ dock: { z: 'br', w: 11, h: 3 } }, 'dock', false)
        ).toBeNull();
    });

    it('switches a block off and back on at a free place', () => {
        const off = toggleBlock({ log: { z: 'ri', w: 6, h: 8 } }, 'log', false);

        expect(off).toEqual({ log: null });
        expect(toggleBlock(off ?? {}, 'log', true)).toEqual({
            log: { z: 'ri', w: 6, h: 8 },
        });
        expect(
            toggleBlock(
                { log: null, party: { z: 'ri', w: 6, h: 8 } },
                'log',
                true
            )?.log?.z
        ).toBe('li');
    });
});
