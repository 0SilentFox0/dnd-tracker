import { describe, expect, it } from 'vitest';

import { worldHud } from '@/lib/utils/world/hud-layout';
import { worldGridFor, type WorldOpen } from '@/lib/utils/world/hud-layout/screen';

const box = { w: 1368, h: 851 };

const closed: WorldOpen = { lists: false, work: null, filters: false };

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
