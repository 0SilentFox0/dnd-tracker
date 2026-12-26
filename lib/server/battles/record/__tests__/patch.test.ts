import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    row: vi.fn(),
    update: vi.fn(async () => ({})),
    getMapMeta: vi.fn(),
    getMap: vi.fn(),
    readScene: vi.fn(async () => Response.json({ full: true })),
}));

vi.mock('@/lib/db', () => {
    const db = {
        campaign: { findUnique: async () => ({ mapLibraryEnabled: false }) },
        battleScene: { update: mocks.update, findUnique: mocks.row },
        battleMapState: { deleteMany: async () => ({}) },
    };

    return {
        prisma: {
            ...db,
            $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
        },
    };
});
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ userId: 'dm' })),
}));
vi.mock('@/lib/server/battles/record/operation', () => ({
    admitBattleRecord: vi.fn(),
    runGuardedBattleRecordOperation: vi.fn(async (_a, run) => run()),
}));
vi.mock('@/lib/server/battles/record/participant-sources', () => ({
    assertParticipantSources: vi.fn(),
    sourceIdsOf: () => [],
}));
vi.mock('@/lib/server/battle-maps/library-service', () => ({
    getMapMeta: mocks.getMapMeta,
    getMap: mocks.getMap,
    lockMapRow: vi.fn(),
}));
vi.mock('@/lib/server/battles/read/battle', () => ({
    readBattleScene: mocks.readScene,
}));

import { BATTLE_CHANGED_ONLY_PARAM } from '@/lib/constants/battle/record';
import { battleRecordHttp } from '@/lib/server/battles/http';

const zones = {
    ally: [{ x: 0, y: 0, w: 2, h: 2 }],
    enemy: [{ x: 5, y: 0, w: 2, h: 2 }],
};

const map = {
    cols: 20,
    rows: 10,
    background: null,
    opacity: 0.3,
    startZones: zones,
};

const hero = { id: 'h1', type: 'character', side: 'ally' };

const row = {
    id: 'b1',
    campaignId: 'c1',
    version: 7,
    status: 'prepared',
    name: 'Bridge',
    description: null,
    turnTimerSeconds: 60,
    participants: [hero],
    map,
    mapId: null,
    mapVersion: null,
};

const linked = { ...row, mapId: 'm1', mapVersion: 4 };

async function patch(
    body: unknown,
    stored: unknown = row,
    query = `?${BATTLE_CHANGED_ONLY_PARAM}=1`
) {
    mocks.row.mockResolvedValue(stored);

    const res = await battleRecordHttp(
        new Request(`http://x/api${query}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
        }),
        'c1',
        'patch',
        'b1'
    );

    expect(res.status).toBe(200);

    return res.json();
}

const short = (changed: unknown) => ({ id: 'b1', version: 8, changed });

describe('battle PATCH answers what it changed (S3-8)', () => {
    beforeEach(() => vi.clearAllMocks());

    it('the new values and the version, without the scene', async () => {
        expect(
            await patch({
                name: 'Gate',
                description: 'Night',
                turnTimerSeconds: null,
                participants: [hero, { ...hero, id: 'h2' }],
            })
        ).toEqual(
            short({
                name: 'Gate',
                description: 'Night',
                turnTimerSeconds: null,
                participants: [hero, { ...hero, id: 'h2' }],
            })
        );
        expect(mocks.readScene).not.toHaveBeenCalled();
    });

    it('fields sent with their old value are left out', async () => {
        expect(
            await patch({
                name: 'Gate',
                description: null,
                turnTimerSeconds: 60,
                participants: [hero],
                map,
            })
        ).toEqual(short({ name: 'Gate' }));
    });

    it('a running battle: the setup list is not in its scene, so not in the answer', async () => {
        expect(
            await patch(
                { name: 'Gate', participants: [] },
                { ...row, status: 'active' }
            )
        ).toEqual(short({ name: 'Gate' }));
    });

    it('a battle without a map stays without one', async () => {
        expect(await patch({ map: null }, { ...row, map: null })).toEqual(
            short({})
        );
    });

    it.each([
        ['own map', row],
        ['library map', linked],
    ])('start zones alone, %s: clipped to the grid', async (_name, stored) => {
        const wide = { ally: [{ x: 18, y: 0, w: 9, h: 2 }], enemy: [] };

        expect(await patch({ startZones: wide }, stored)).toEqual(
            short({
                startZones: { ally: [{ x: 18, y: 0, w: 2, h: 2 }], enemy: [] },
            })
        );
        expect(await patch({ startZones: null }, stored)).toEqual(
            short({ startZones: null })
        );
        expect(mocks.readScene).not.toHaveBeenCalled();
    });

    it('own map sent whole with other zones: only the zones', async () => {
        const next = { ally: zones.enemy, enemy: zones.ally };

        expect(await patch({ map: { ...map, startZones: next } })).toEqual(
            short({ startZones: next })
        );
    });

    it('a tab that does not ask for the short answer gets the scene', async () => {
        expect(await patch({ name: 'Gate' }, row, '')).toEqual({ full: true });
        expect(mocks.update).toHaveBeenCalled();
    });

    describe('another map is answered with the scene', () => {
        beforeEach(() => {
            mocks.getMapMeta.mockResolvedValue({
                campaignId: 'c1',
                version: 5,
                cols: 20,
                rows: 10,
                header: { ...map, startZones: undefined },
            });
            mocks.getMap.mockResolvedValue({
                cols: 20,
                rows: 10,
                map,
                walls: [],
                bars: [],
            });
        });

        it.each<[string, unknown, unknown]>([
            ['own map edited', { map: { ...map, opacity: 1 } }, row],
            ['own map removed', { map: null }, row],
            ['first own map', { map }, { ...row, map: null }],
            ['library map linked', { mapId: 'm2' }, row],
            ['library map pinned again', { mapId: 'm1' }, linked],
            ['library map unlinked', { mapId: null }, linked],
        ])('%s', async (_name, body, stored) => {
            expect(await patch(body, stored)).toEqual({ full: true });
            expect(mocks.update).toHaveBeenCalled();
            expect(mocks.readScene).toHaveBeenCalledWith({
                id: 'c1',
                battleId: 'b1',
            });
        });
    });
});
