import { describe, expect, it } from 'vitest';

import {
    LOCATION_INSIDE_MAX,
    WORLD_DEFAULT_POINT_NAMES,
} from '@/lib/constants/campaign/world';
import { collectInside, type InsideInput } from '@/lib/utils/world/location/inside';
import type { WorldMarker } from '@/types/campaign/world';

const square: WorldMarker['polygon'] = [
    [0.2, 0.2],
    [0.6, 0.2],
    [0.6, 0.6],
    [0.2, 0.6],
    [0.2, 0.2],
];

const mk = (over: Partial<WorldMarker> & { id: string }): WorldMarker => ({
    mapId: 'map1',
    kind: 'point',
    x: 0.4,
    y: 0.4,
    polygon: null,
    name: over.id,
    icon: 'city',
    color: null,
    dmNote: 'DM-SECRET',
    description: 'DESC-SECRET',
    alwaysVisible: false,
    sortOrder: 0,
    childMapId: null,
    layerId: null,
    labelMode: null,
    fillOpacity: null,
    ...over,
});

const zone = mk({ id: 'z', kind: 'zone', polygon: square, x: 0, y: 0 });

const dm = { isDM: true } as const;

const player = (visible: string[], maps: string[] = []) =>
    ({
        isDM: false,
        visibleIds: new Set(visible),
        allowedMaps: new Set(maps),
    }) as const;

const base = (over: Partial<InsideInput> = {}): InsideInput => ({
    marker: zone,
    mapMarkers: [],
    childMap: null,
    quests: [],
    enemies: [],
    scenes: [],
    viewer: dm,
    ...over,
});

describe('collectInside markers', () => {
    it('keeps points inside the zone and drops those outside', () => {
        const out = collectInside(
            base({
                mapMarkers: [
                    mk({ id: 'in' }),
                    mk({ id: 'out', x: 0.9, y: 0.9 }),
                ],
            })
        );

        expect(out.markers.map((m) => m.id)).toEqual(['in']);
    });

    it('uses the centroid of another zone', () => {
        const inner = mk({
            id: 'inner',
            kind: 'zone',
            polygon: [
                [0.3, 0.3],
                [0.4, 0.3],
                [0.4, 0.4],
                [0.3, 0.4],
                [0.3, 0.3],
            ],
        });

        const outer = mk({
            id: 'outer',
            kind: 'zone',
            polygon: [
                [0.5, 0.5],
                [0.9, 0.5],
                [0.9, 0.9],
                [0.5, 0.9],
                [0.5, 0.5],
            ],
        });

        const out = collectInside(base({ mapMarkers: [inner, outer] }));

        expect(out.markers.map((m) => m.id)).toEqual(['inner']);
    });

    it('excludes the marker itself and empty placeholders', () => {
        const out = collectInside(
            base({
                mapMarkers: [
                    zone,
                    mk({ id: 'p', name: WORLD_DEFAULT_POINT_NAMES[0], icon: null, description: null }),
                    mk({ id: 'ok' }),
                ],
            })
        );

        expect(out.markers.map((m) => m.id)).toEqual(['ok']);
    });

    it('returns no markers for a point marker', () => {
        const out = collectInside(
            base({
                marker: mk({ id: 'pt' }),
                mapMarkers: [mk({ id: 'in' })],
            })
        );

        expect(out.markers).toEqual([]);
    });

    it('sorts by sortOrder then name and caps the list', () => {
        const many = Array.from({ length: LOCATION_INSIDE_MAX + 5 }, (_, i) =>
            mk({ id: `m${i}`, name: `n${String(i).padStart(3, '0')}` })
        );

        const out = collectInside(base({ mapMarkers: many }));

        expect(out.markers).toHaveLength(LOCATION_INSIDE_MAX);

        const sorted = collectInside(
            base({
                mapMarkers: [
                    mk({ id: 'b', name: 'B' }),
                    mk({ id: 'a', name: 'A' }),
                    mk({ id: 'c', name: 'C', sortOrder: -1 }),
                ],
            })
        );

        expect(sorted.markers.map((m) => m.id)).toEqual(['c', 'a', 'b']);
    });

    it('shows a player only visible markers', () => {
        const out = collectInside(
            base({
                mapMarkers: [mk({ id: 'seen' }), mk({ id: 'hidden' })],
                viewer: player(['seen']),
            })
        );

        expect(out.markers.map((m) => m.id)).toEqual(['seen']);
    });
});

describe('collectInside quests, child map and DM-only sections', () => {
    const quests = [
        { id: 'q1', title: 'A', status: 'active', visible: true },
        { id: 'q2', title: 'B', status: 'weird', visible: false },
        { id: 'q3', title: 'C', status: 'failed', visible: true },
    ];

    it('hides invisible quests from players and normalizes status', () => {
        expect(
            collectInside(base({ quests, viewer: player([]) })).quests.map(
                (q) => q.id
            )
        ).toEqual(['q1', 'q3']);

        expect(
            collectInside(base({ quests })).quests.map((q) => q.status)
        ).toEqual(['active', 'active', 'failed']);
    });

    it('nulls an unknown child map for players only', () => {
        const childMap = { id: 'c1', name: 'Inner' };

        expect(
            collectInside(base({ childMap, viewer: player([]) })).childMap
        ).toBeNull();
        expect(
            collectInside(base({ childMap, viewer: player([], ['c1']) }))
                .childMap
        ).toEqual(childMap);
        expect(collectInside(base({ childMap })).childMap).toEqual(childMap);
    });

    it('omits enemies and scenes as keys for players even when passed', () => {
        const out = collectInside(
            base({
                enemies: [
                    {
                        id: 'e',
                        name: 'Orc',
                        icon: null,
                        mapId: 'map1',
                        x: 0.4,
                        y: 0.4,
                    },
                ],
                scenes: [{ pageId: 'p', title: 'S', sectionIds: ['s'] }],
                viewer: player([]),
            })
        );

        expect('enemies' in out).toBe(false);
        expect('scenes' in out).toBe(false);
    });

    it('gives the DM enemies inside the zone and on the child map plus scenes', () => {
        const pin = (id: string, mapId: string, x: number, y: number) => ({
            id,
            name: id,
            icon: null,
            mapId,
            x,
            y,
        });

        const out = collectInside(
            base({
                childMap: { id: 'c1', name: 'Inner' },
                enemies: [
                    pin('in', 'map1', 0.4, 0.4),
                    pin('out', 'map1', 0.9, 0.9),
                    pin('child', 'c1', 0.9, 0.9),
                    pin('other', 'map2', 0.4, 0.4),
                ],
                scenes: [{ pageId: 'p', title: 'S', sectionIds: ['s'] }],
            })
        );

        expect(out.enemies?.map((e) => e.id)).toEqual(['in', 'child']);
        expect(out.scenes).toHaveLength(1);
    });

    it('leaks no private marker or pin fields', () => {
        const out = collectInside(
            base({
                mapMarkers: [mk({ id: 'in' })],
                quests,
                enemies: [
                    {
                        id: 'e',
                        name: 'Orc',
                        icon: null,
                        mapId: 'map1',
                        x: 0.4,
                        y: 0.4,
                    },
                ],
            })
        );

        const keys = new Set<string>();

        JSON.stringify(out, (k, v) => {
            keys.add(k);

            return v;
        });

        for (const banned of ['dmNote', 'description', 'notes', 'reward', 'x', 'y'])
            expect(keys.has(banned)).toBe(false);
    });
});
