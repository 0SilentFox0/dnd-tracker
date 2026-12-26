import { describe, expect, it } from 'vitest';

import { shownZoneLabels, zoneLabelSize, zoneLabelVisible } from '@/lib/utils/world/zones/labels';
import type { Polygon, WorldMarker } from '@/types/campaign/world';

const square = (s: number): Polygon => [
    [0, 0],
    [s, 0],
    [s, s],
    [0, s],
    [0, 0],
];

const base = {
    zoom: 1,
    known: false,
    fogless: false,
    clashes: false,
    overlaps: false,
    hovered: false,
};

describe('zoneLabelSize', () => {
    it('clamps to the min and max', () => {
        expect(zoneLabelSize(square(0.001), 1)).toBe(11);
        expect(zoneLabelSize(square(0.9), 8)).toBe(22);
    });

    it('grows with zoom for the same zone', () => {
        expect(zoneLabelSize(square(0.1), 4)).toBeGreaterThan(
            zoneLabelSize(square(0.1), 1)
        );
    });
});

describe('zoneLabelVisible', () => {
    it('shows at low zoom and hides past the hide zoom', () => {
        expect(zoneLabelVisible(base)).toBe(true);
        expect(zoneLabelVisible({ ...base, zoom: 5 })).toBe(false);
    });

    it('keeps known and fogless labels at any zoom', () => {
        expect(zoneLabelVisible({ ...base, zoom: 8, known: true })).toBe(true);
        expect(zoneLabelVisible({ ...base, zoom: 8, fogless: true })).toBe(true);
    });

    it('hides on clashes but hover wins', () => {
        expect(zoneLabelVisible({ ...base, clashes: true, known: true })).toBe(
            false
        );
        expect(
            zoneLabelVisible({ ...base, zoom: 8, overlaps: true, hovered: true })
        ).toBe(true);
    });
});

describe('zoneLabelVisible labelMode', () => {
    it('hidden wins even when hovered', () => {
        expect(
            zoneLabelVisible({ ...base, hovered: true, labelMode: 'hidden' })
        ).toBe(false);
        expect(
            zoneLabelVisible({ ...base, known: true, labelMode: 'hidden' })
        ).toBe(false);
    });

    it('always shows despite clashes, overlaps and high zoom', () => {
        expect(
            zoneLabelVisible({
                ...base,
                zoom: 8,
                clashes: true,
                overlaps: true,
                labelMode: 'always',
            })
        ).toBe(true);
    });

    it('auto behaves like no mode', () => {
        const cases = [
            { ...base },
            { ...base, zoom: 5 },
            { ...base, clashes: true },
            { ...base, hovered: true, overlaps: true },
        ];

        for (const c of cases)
            expect(zoneLabelVisible({ ...c, labelMode: 'auto' })).toBe(
                zoneLabelVisible(c)
            );
    });
});

describe('shownZoneLabels', () => {
    const zone = (id: string, x: number, over: Partial<WorldMarker> = {}) =>
        ({ id, kind: 'zone', x, y: 0.5, alwaysVisible: false, labelMode: null, ...over }) as WorldMarker;

    const scene = {
        zoom: 1,
        compact: false,
        fogless: false,
        pins: [],
        spotOf: ({ x, y }: WorldMarker) => ({ x, y }),
    };

    const shown = (markers: WorldMarker[], over: Partial<Parameters<typeof shownZoneLabels>[1]> = {}) => [
        ...shownZoneLabels(markers, { ...scene, ...over }),
    ];

    it('skips pins and gives way to a pin next to the label', () => {
        const markers = [zone('a', 0.2), zone('b', 0.8), { ...zone('p', 0.5), kind: 'point' } as WorldMarker];

        expect(shown(markers)).toEqual(['a', 'b']);
        expect(shown(markers, { pins: [{ x: 0.21, y: 0.5 }] })).toEqual(['b']);
    });

    it('neighbours push each other out in compact mode only, the first one stays', () => {
        const markers = [zone('a', 0.5), zone('b', 0.6), zone('c', 0.7)];

        expect(shown(markers)).toEqual(['a', 'b', 'c']);
        expect(shown(markers, { compact: true })).toEqual(['a', 'c']);
    });

    it('a label that is not drawn does not push the next one', () => {
        const markers = [zone('a', 0.5, { labelMode: 'hidden' }), zone('b', 0.6)];

        expect(shown(markers, { compact: true })).toEqual(['b']);
    });

    it('measures from the spot it is given, not from the marker', () => {
        expect(
            shown([zone('a', 0.2)], { pins: [{ x: 0.2, y: 0.5 }], spotOf: () => ({ x: 0.9, y: 0.9 }) })
        ).toEqual(['a']);
    });
});
