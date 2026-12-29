import { describe, expect, it } from 'vitest';

import { createHudLayout, spotAt, spotTowards } from '@/lib/utils/common/hud-layout';

const block = {
    min: { w: 2, h: 2 },
    max: { w: 8, h: 8 },
    px: { row: { w: 10, h: 10 } },
    audience: 'all' as const,
};

type Id = 'map' | 'note';

const hud = createHudLayout<Id>({
    blocks: {
        map: {
            ...block,
            zones: ['tl', 'tr', 'bl', 'br'],
            default: { z: 'tl', w: 4, h: 4 },
        },
        note: {
            ...block,
            zones: ['br'],
            default: { z: 'br', w: 4, h: 4 },
        },
    },
    priority: ['map', 'note'],
});

// 40 px cells
const box = { w: 1304, h: 744 };

const blocks = hud.defaults;

const spots = () => hud.dropSpots(blocks, 'map', 'dm', box);

const at = (x: number, y: number) => spotAt(spots(), { x, y }, box);

describe('dropSpots', () => {
    it('lists the own place and every other allowed zone', () => {
        expect(spots().map((s) => [s.zone, !!s.stay])).toEqual([
            ['tl', true],
            ['tr', false],
            ['bl', false],
            ['br', false],
        ]);
    });

    it('names the blocker of a zone that cannot be swapped into', () => {
        expect(spots().find((s) => s.zone === 'br')?.refusal).toEqual({
            reason: 'busy',
            names: ['note'],
        });
    });
});

describe('spotAt', () => {
    it('takes a drop inside a footprint', () => {
        expect(at(1270, 30)?.zone).toBe('tr');
    });

    it('takes a drop within two cells of a footprint', () => {
        // the footprint of `tr` starts at x = 1132
        expect(at(1060, 30)?.zone).toBe('tr');
    });

    it('refuses a drop farther than that from every footprint', () => {
        expect(at(652, 372)).toBeNull();
    });
});

describe('spotTowards', () => {
    it('goes to the nearest zone that way', () => {
        expect(spotTowards(spots(), 'right')?.zone).toBe('tr');
        expect(spotTowards(spots(), 'down')?.zone).toBe('bl');
        expect(spotTowards(spots(), 'left')).toBeNull();
    });
});

describe('moveRefusal', () => {
    it('tells a foreign zone, a lock and a blocker apart', () => {
        expect(hud.moveRefusal(blocks, 'map', 'tc')?.reason).toBe('zone');
        expect(hud.moveRefusal(blocks, 'map', 'tr')).toBeNull();
        expect(
            hud.moveRefusal(
                { ...blocks, map: { z: 'tl', w: 4, h: 4, lock: true } },
                'map',
                'tr'
            )
        ).toEqual({ reason: 'locked', name: 'map' });
    });
});

describe('askSize', () => {
    const ask = (w: number, from = blocks) =>
        hud.askSize(from, 'map', { w }, 'dm', box);

    it('resizes without a word when the size fits', () => {
        const { blocks: next, refusal } = ask(6);

        expect(next.map?.w).toBe(6);
        expect(refusal).toBeNull();
    });

    it('says the greatest and the smallest size in px', () => {
        expect(ask(20).refusal).toEqual({ reason: 'max', px: 316 });
        expect(ask(1).refusal).toEqual({ reason: 'min', px: 76 });
    });

    it('names the neighbour that stops the block', () => {
        const near = { ...blocks, note: { z: 'tc' as const, w: 20, h: 4 } };

        expect(ask(8, near).refusal).toEqual({
            reason: 'busy',
            names: ['note'],
        });
    });
});
