import { beforeEach, describe, expect, it, vi } from 'vitest';

import { knownDestination, travelDestinationsFor } from '@/lib/server/world/travel/destinations';

const listWorldMaps = vi.fn();

const readWorldMapDetails = vi.fn();

const listLayerInputsOf = vi.fn();

vi.mock('@/lib/server/world/map/store', () => ({
    listWorldMaps: (...a: unknown[]) => listWorldMaps(...a),
    readWorldMapDetails: (...a: unknown[]) => readWorldMapDetails(...a),
    toWorldMap: (row: unknown) => row,
    toWorldMarker: (row: unknown) => row,
}));

vi.mock('@/lib/server/world/map/layer-store', () => ({
    listLayerInputsOf: (...a: unknown[]) => listLayerInputsOf(...a),
}));

const readViewerScope = vi.fn();

vi.mock('@/lib/server/world/map/view-handlers', () => ({
    readViewerScope: (...a: unknown[]) => readViewerScope(...a),
}));

const activePlayerHeroes = vi.fn();

vi.mock('@/lib/server/world/travel/store', () => ({
    activePlayerHeroes: (...a: unknown[]) => activePlayerHeroes(...a),
}));

const markerFind = vi.fn();

vi.mock('@/lib/db', () => ({
    prisma: { worldMarker: { findFirst: (...a: unknown[]) => markerFind(...a) } },
}));

const marker = (id: string, x: number, over: Record<string, unknown> = {}) => ({
    id,
    mapId: 'map1',
    kind: 'point',
    x,
    y: 0.5,
    polygon: null,
    name: id,
    alwaysVisible: false,
    layerId: null,
    ...over,
});

const detail = {
    campaignId: 'camp',
    map: {
        id: 'map1',
        name: 'World',
        fogEnabled: true,
        revealRadius: 0.1,
        width: 100,
        height: 100,
    },
    markers: [marker('seen', 0.5), marker('hidden', 0.9), marker('', 0.5)],
};

describe('travelDestinationsFor', () => {
    it('skips untouched default point placeholders', async () => {
        readWorldMapDetails.mockResolvedValue(
            new Map([
                [
                    'map1',
                    {
                        ...detail,
                        markers: [
                            marker('seen', 0.5),
                            marker('x', 0.5, { name: 'New point' }),
                        ],
                    },
                ],
            ])
        );

        const res = await travelDestinationsFor('camp', 'c', {
            userId: 'dm',
            isDM: true,
        });

        expect(res.maps[0].markers.map((m) => m.id)).toEqual(['seen']);
    });

    beforeEach(() => {
        vi.clearAllMocks();
        listWorldMaps.mockResolvedValue([{ id: 'map1', name: 'World' }]);
        readWorldMapDetails.mockResolvedValue(new Map([['map1', detail]]));
        listLayerInputsOf.mockResolvedValue(new Map());
        markerFind.mockImplementation(
            async ({ where }: { where: { id: string } }) => {
                const found = detail.markers.find((k) => k.id === where.id);

                return found ? { ...found, map: detail.map } : null;
            }
        );
        activePlayerHeroes.mockResolvedValue([{ id: 'c' }, { id: 'c2' }]);
        readViewerScope.mockResolvedValue({
            allMaps: [{ id: 'map1', name: 'World' }],
            allowed: new Set(['map1']),
            reveals: [
                {
                    mapId: 'map1',
                    characterId: 'c',
                    shape: { t: 'p', x: 0.5, y: 0.5 },
                },
            ],
        });
    });

    it('a player gets only markers revealed to the character', async () => {
        const res = await travelDestinationsFor('camp', 'c', {
            userId: 'u',
            isDM: false,
        });

        expect(res.maps).toEqual([
            {
                id: 'map1',
                name: 'World',
                markers: [{ id: 'seen', name: 'seen', x: 0.5, y: 0.5 }],
            },
        ]);
        expect(readViewerScope).toHaveBeenCalledWith('camp', ['c', 'c2']);
    });

    it('a DM gets every named marker regardless of fog', async () => {
        const res = await travelDestinationsFor('camp', 'c', {
            userId: 'dm',
            isDM: true,
        });

        expect(res.maps[0].markers.map((m) => m.id)).toEqual([
            'seen',
            'hidden',
        ]);
        expect(readViewerScope).not.toHaveBeenCalled();
    });

    it('skips maps the character does not know', async () => {
        readViewerScope.mockResolvedValue({
            allMaps: [{ id: 'map1', name: 'World' }],
            allowed: new Set(),
            reveals: [],
        });

        const res = await travelDestinationsFor('camp', 'c', {
            userId: 'u',
            isDM: false,
        });

        expect(res.maps).toEqual([]);
    });

    it('knownDestination resolves a visible marker and rejects others', async () => {
        const viewer = { userId: 'u', isDM: false };

        await expect(
            knownDestination('camp', 'c', viewer, 'seen')
        ).resolves.toMatchObject({
            dest: { id: 'map1' },
            marker: { id: 'seen' },
        });
        await expect(
            knownDestination('camp', 'c', viewer, 'hidden')
        ).resolves.toBeNull();
    });

    it('reads markers and layers of every known map at once', async () => {
        const ids = ['map1', 'map2', 'map3'];

        readViewerScope.mockResolvedValue({
            allMaps: [...ids, 'unknown'].map((id) => ({ id, name: id })),
            allowed: new Set(ids),
            reveals: [],
        });

        await travelDestinationsFor('camp', 'c', { userId: 'u', isDM: false });

        expect(readWorldMapDetails).toHaveBeenCalledExactlyOnceWith(ids);
        expect(listLayerInputsOf).toHaveBeenCalledExactlyOnceWith(ids);
    });

    it('knownDestination loads the map of the marker only', async () => {
        await knownDestination('camp', 'c', { userId: 'u', isDM: false }, 'seen');

        expect(readWorldMapDetails).not.toHaveBeenCalled();
        expect(listLayerInputsOf).toHaveBeenCalledExactlyOnceWith(['map1']);
    });
});
