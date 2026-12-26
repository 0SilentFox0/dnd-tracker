import { describe, expect, it } from 'vitest';

import { groupPins } from '../pin-groups';

import type { WorldMarker } from '@/types/campaign/world';

const pin = (id: string, x: number, icon: string | null = 'city') =>
    ({ id, kind: 'point', x, y: 0.5, polygon: null, icon }) as WorldMarker;

const view = { zoom: 1, box: { width: 1000, height: 1000 }, threshold: 28 };

describe('groupPins', () => {
    it('the highest rank stands for the group, whatever the input order', () => {
        const { clusters, clustered } = groupPins(
            [pin('village', 0.5, 'village'), pin('castle', 0.51, 'castle')],
            view
        );

        expect([...clusters.keys()]).toEqual(['castle']);
        expect(clusters.get('castle')?.items.map((m) => m.id)).toEqual(['castle', 'village']);
        expect([...clustered].sort()).toEqual(['castle', 'village']);
    });

    it('a lone pin is no cluster', () => {
        const { clusters, clustered } = groupPins([pin('a', 0.1), pin('b', 0.9)], view);

        expect(clusters.size).toBe(0);
        expect(clustered.size).toBe(0);
    });

    it('zoom spreads a group, a missing box switches grouping off', () => {
        const pins = [pin('a', 0.5), pin('b', 0.51)];

        expect(groupPins(pins, view).clusters.size).toBe(1);
        expect(groupPins(pins, { ...view, zoom: 3 }).clusters.size).toBe(0);
        expect(groupPins(pins, { ...view, box: null }).clusters.size).toBe(0);
    });

    it('leaves the input order alone', () => {
        const pins = [pin('v', 0.5, 'village'), pin('c', 0.9, 'castle')];

        groupPins(pins, view);
        expect(pins.map((m) => m.id)).toEqual(['v', 'c']);
    });
});
