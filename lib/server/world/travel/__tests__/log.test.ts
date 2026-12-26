import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    findLogs: vi.fn(),
    findChars: vi.fn(),
    findMarkers: vi.fn(),
    listWorldMaps: vi.fn(),
    visible: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldTravelLog: { findMany: m.findLogs },
        character: { findMany: m.findChars },
        worldMarker: { findMany: m.findMarkers },
    },
}));
vi.mock('@/lib/server/world/map/store', () => ({
    listWorldMaps: m.listWorldMaps,
}));

vi.mock('@/lib/server/world/map/visible-markers', () => ({
    visibleMarkersOf: m.visible,
}));

import { readTravelLog } from '@/lib/server/world/travel/log';

beforeEach(() => {
    vi.clearAllMocks();
    m.findChars.mockResolvedValue([
        { id: 'h1', name: 'Aria' },
        { id: 'h2', name: 'Borin' },
    ]);
    m.findMarkers.mockResolvedValue([]);
    m.visible.mockResolvedValue(new Set());
    m.listWorldMaps.mockResolvedValue([{ id: 'm1', name: 'World' }]);
});

const player = { userId: 'p1', heroIds: ['h1'] };

describe('readTravelLog', () => {
    const row = {
        id: 'r1',
        mapId: 'm1',
        characterIds: ['h1', 'h2'],
        from: { mapId: 'm1', x: 0, y: 0 },
        to: { mapId: 'm1', x: 0.3, y: 0.4 },
        toMarkerId: null,
        rest: 'long',
        kind: 'rest',
        createdAt: new Date(0),
    };

    it('rest entry for a player: only own heroes, from is null', async () => {
        m.findLogs.mockResolvedValue([row]);

        const [entry] = await readTravelLog('c1', 10, player);

        expect(entry).toMatchObject({
            kind: 'rest',
            rest: 'long',
            from: null,
            heroes: [{ id: 'h1', name: 'Aria' }],
        });
        expect(m.findLogs.mock.calls[0][0].where).toEqual({
            campaignId: 'c1',
            characterIds: { hasSome: ['h1'] },
        });
    });

    it('rest entry for the DM keeps every hero and from', async () => {
        m.findLogs.mockResolvedValue([row]);

        const [entry] = await readTravelLog('c1', 10);

        expect(entry.heroes).toHaveLength(2);
        expect(entry.from).toEqual(row.from);
    });

    it('a marker the player does not see has no name in their journal', async () => {
        const to = { ...row, rest: 'none', kind: 'travel' };

        m.findLogs.mockResolvedValue([
            { ...to, id: 'r1', toMarkerId: 'seen' },
            { ...to, id: 'r2', toMarkerId: 'secret' },
        ]);
        m.findMarkers.mockResolvedValue([
            { id: 'seen', name: 'Inn' },
            { id: 'secret', name: 'Traitor camp' },
        ]);
        m.visible.mockResolvedValue(new Set(['seen']));

        const names = async (viewer?: typeof player) =>
            (await readTravelLog('c1', 10, viewer)).map((e) => e.toMarkerName);

        expect(await names(player)).toEqual(['Inn', null]);
        expect(m.visible).toHaveBeenCalledWith('c1', 'p1', ['m1', 'm1']);
        expect(await names()).toEqual(['Inn', 'Traitor camp']);
    });
});
