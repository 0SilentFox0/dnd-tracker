import { describe, expect, it } from 'vitest';

import { visibleFrom } from '../shadowcast';

import type { BattleMapConfig } from '@/types/battle/grid';

const corridor = (over: Partial<BattleMapConfig> = {}): BattleMapConfig => ({
    cols: 12,
    rows: 1,
    background: null,
    opacity: 1,
    ...over,
});

const AT = { x: 2, y: 0 };

const FAR = '6:0';

describe('visibleFrom remembers a sight fan per map object', () => {
    it('answers the same question on the same map with the same set', () => {
        const map = corridor();

        expect(visibleFrom(map, AT, 8)).toBe(visibleFrom(map, { ...AT }, 8));
    });

    it('a moved viewer or another radius gets its own fan', () => {
        const map = corridor();

        expect(visibleFrom(map, AT, 8).has(FAR)).toBe(true);
        expect(visibleFrom(map, AT, 3).has(FAR)).toBe(false);
        expect(visibleFrom(map, { x: 0, y: 0 }, 5).has(FAR)).toBe(false);
        expect(visibleFrom(map, { x: 1, y: 0 }, 5).has(FAR)).toBe(true);
    });

    it('an opened door, a new wall, darkness and a blocked cell are seen at once', () => {
        const closed = corridor({ doors: { '3:0:e': { open: false } } });

        const opened = { ...closed, doors: { '3:0:e': { open: true } } };

        expect(visibleFrom(closed, AT, 8).has(FAR)).toBe(false);
        expect(visibleFrom(opened, AT, 8).has(FAR)).toBe(true);
        expect(visibleFrom({ ...opened, walls: ['4:0:e'] }, AT, 8).has(FAR)).toBe(false);
        expect(
            visibleFrom({ ...opened, terrain: { '4:0': { kind: 'hazard', light: 'darkness' } } }, AT, 8).has(FAR)
        ).toBe(false);
        expect(visibleFrom({ ...opened, sightBlocked: ['4:0'] }, AT, 8).has(FAR)).toBe(false);
        expect(visibleFrom(closed, AT, 8).has(FAR)).toBe(false);
    });

    it('tiles that block sight and an illusion seen through do not share a fan', () => {
        const map = corridor({
            terrain: { '4:0': { kind: 'hazard', blocksSight: true } },
        });

        const through = new Set(['4:0']);

        expect(visibleFrom(map, AT, 8).has(FAR)).toBe(false);
        expect(visibleFrom(map, AT, 8, undefined, through).has(FAR)).toBe(true);
        expect(visibleFrom(map, AT, 8).has(FAR)).toBe(false);
        expect(visibleFrom(map, AT, 8, new Set(['5:0']), through).has(FAR)).toBe(false);
        expect(visibleFrom(map, AT, 8, undefined, new Set(through)).has(FAR)).toBe(true);
    });

    it('stays correct once more fans were asked for than are kept', () => {
        const map = corridor({ cols: 400 });

        for (let x = 0; x < 400; x++) visibleFrom(map, { x, y: 0 }, 2);

        expect([...visibleFrom(map, { x: 0, y: 0 }, 2)]).toEqual(['0:0', '1:0', '2:0']);
    });
});
