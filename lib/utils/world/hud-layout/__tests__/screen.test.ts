import { describe, expect, it } from 'vitest';

import { worldHud } from '@/lib/utils/world/hud-layout';
import {
    resolveWorldHud,
    worldGridFor,
    type WorldOpen,
} from '@/lib/utils/world/hud-layout/screen';

const box = { w: 1368, h: 851 };

const closed: WorldOpen = {
    lists: false,
    places: true,
    work: null,
    filters: false,
};

const noPanels = { ...worldHud.defaults, places: null, work: null };

describe('the world map grid', () => {
    it('opens details with no place by itself, travel only from the menu', () => {
        const details = worldGridFor(noPanels, 'dm', box, {
            ...closed,
            work: 'details',
        });

        expect(details?.demand).toBe('work');
        expect(details?.listed).toContain('work');

        const travel = worldGridFor(noPanels, 'dm', box, {
            ...closed,
            work: 'travel',
        });

        expect(travel?.demand).toBeNull();
        expect(travel?.listed).toEqual(['places', 'work']);
    });

    it('lists only panels that have something to show', () => {
        expect(worldGridFor(noPanels, 'dm', box, closed)?.listed).toEqual([
            'places',
        ]);
    });

    it('asks for no place when the block has one', () => {
        const grid = worldGridFor(worldHud.defaults, 'dm', box, {
            lists: true,
            work: 'details',
            filters: false,
        });

        expect(grid?.demand).toBeNull();
    });

    it('gives the player no DM blocks', () => {
        const grid = worldGridFor(worldHud.defaults, 'player', box, closed);

        expect(grid?.placed.view).toBeUndefined();
        expect(grid?.placed.tools).toBeUndefined();
    });
});

describe('the call in the world grid', () => {
    const withCall =
        worldHud.toggleBlock(worldHud.defaults, 'call', true) ??
        worldHud.defaults;

    it('keeps the full height when its block has a place', () => {
        const { hud, lift } = resolveWorldHud(withCall, 'dm', box, 200);

        expect(hud?.placed.call).toBeDefined();
        expect(lift).toBe(0);
    });

    it('floats and shortens the grid when switched off', () => {
        const tall = resolveWorldHud(worldHud.defaults, 'dm', box, 0);

        const short = resolveWorldHud(worldHud.defaults, 'dm', box, 120);

        expect(short.lift).toBe(120);

        const foot = (r: typeof tall) => {
            const zoom = r.hud?.placed.zoom?.px;

            return zoom ? zoom.y + zoom.h : 0;
        };

        expect(foot(short)).toBeLessThanOrEqual(box.h - 120);
        expect(foot(tall)).toBeGreaterThan(box.h - 120);
    });
});

describe('an empty journey block', () => {
    it('is not offered in the panels menu', () => {
        const grid = worldGridFor(noPanels, 'dm', box, {
            ...closed,
            places: false,
        });

        expect(grid?.listed).not.toContain('places');
    });
});
