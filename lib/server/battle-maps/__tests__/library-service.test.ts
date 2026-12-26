import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => {
    const maps = new Map<string, Record<string, unknown>>();

    type MapRowData = {
        campaignId?: string;
        name?: string;
        cols?: number;
        rows?: number;
        header?: unknown;
        chunks?: { create: Omit<(typeof chunks)[number], 'mapId'>[] };
        versions?: { create: Omit<(typeof versions)[number], 'mapId'> };
        mapVersion?: number | { increment?: number };
        [key: string]: unknown;
    };

    const chunks: {
        mapId: string;
        cx: number;
        cy: number;
        data: string;
        tileLayers?: unknown;
    }[] = [];

    const versions: {
        mapId: string;
        version: number;
        payload: unknown;
    }[] = [];

    const scenes: { mapId: string; mapVersion: number | null }[] = [];

    const arts = new Map<string, Record<string, unknown>>();

    const terrains = new Map<string, Record<string, unknown>>();

    let seq = 0;

    const api = {
        battleMap: {
            create: vi.fn(async ({ data }: { data: MapRowData }) => {
                const id = `m${++seq}`;

                const row = {
                    id,
                    campaignId: data.campaignId,
                    name: data.name,
                    cols: data.cols,
                    rows: data.rows,
                    header: data.header,
                    mapVersion: 1,
                    updatedAt: new Date(0),
                };

                maps.set(id, row);

                for (const c of data.chunks?.create ?? [])
                    chunks.push({ mapId: id, ...c });

                if (data.versions?.create)
                    versions.push({ mapId: id, ...data.versions.create });

                return row;
            }),
            findUnique: vi.fn(
                async ({ where }: { where: { id: string } }) =>
                    maps.get(where.id) ?? null
            ),
            findMany: vi.fn(async () => [...maps.values()]),
            count: vi.fn(async () => maps.size),
            findUniqueOrThrow: vi.fn(
                async ({ where }: { where: { id: string } }) => {
                    const row = maps.get(where.id);

                    if (!row) throw new Error('not found');

                    return row;
                }
            ),
            updateMany: vi.fn(
                async ({
                    where,
                    data,
                }: {
                    where: { id: string; mapVersion: number };
                    data: MapRowData;
                }) => {
                    const row = maps.get(where.id) as
                        | Record<string, unknown>
                        | undefined;

                    if (
                        !row ||
                        typeof row.mapVersion !== 'number' ||
                        row.mapVersion !== where.mapVersion
                    )
                        return { count: 0 };

                    const { mapVersion, ...rest } = data;

                    const increment =
                        typeof mapVersion === 'object'
                            ? (mapVersion.increment ?? 0)
                            : 0;

                    Object.assign(row, rest, {
                        mapVersion: row.mapVersion + increment,
                    });

                    return { count: 1 };
                }
            ),
            delete: vi.fn(async ({ where }: { where: { id: string } }) => {
                maps.delete(where.id);
            }),
        },
        battleMapChunk: {
            findMany: vi.fn(async ({ where }: { where: { mapId: string } }) =>
                chunks.filter((c) => c.mapId === where.mapId)
            ),
            deleteMany: vi.fn(
                async ({ where }: { where: { mapId: string } }) => {
                    for (let i = chunks.length - 1; i >= 0; i--)
                        if (chunks[i].mapId === where.mapId)
                            chunks.splice(i, 1);
                }
            ),
            createMany: vi.fn(async ({ data }: { data: typeof chunks }) => {
                chunks.push(...data);
            }),
        },
        battleMapVersion: {
            findMany: vi.fn(async ({ where }: { where: { mapId: string } }) =>
                versions.filter((v) => v.mapId === where.mapId)
            ),
            findUnique: vi.fn(
                async ({
                    where,
                }: {
                    where: {
                        mapId_version: { mapId: string; version: number };
                    };
                }) =>
                    versions.find(
                        (v) =>
                            v.mapId === where.mapId_version.mapId &&
                            v.version === where.mapId_version.version
                    ) ?? null
            ),
            create: vi.fn(async ({ data }: { data: (typeof versions)[0] }) => {
                versions.push(data);
            }),
            deleteMany: vi.fn(
                async ({
                    where,
                }: {
                    where: {
                        mapId: string;
                        version: { lt: number; notIn: number[] };
                    };
                }) => {
                    for (let i = versions.length - 1; i >= 0; i--) {
                        const v = versions[i];

                        if (
                            v.mapId === where.mapId &&
                            v.version < where.version.lt &&
                            !where.version.notIn.includes(v.version)
                        )
                            versions.splice(i, 1);
                    }
                }
            ),
        },
        battleMapArt: {
            findUnique: vi.fn(
                async ({ where }: { where: { mapId: string } }) =>
                    arts.get(where.mapId) ?? null
            ),
            create: vi.fn(async ({ data }: { data: { mapId: string } }) => {
                arts.set(data.mapId, data);

                return data;
            }),
            count: vi.fn(async ({ where }: { where: { mapId: string } }) =>
                arts.has(where.mapId) ? 1 : 0
            ),
        },
        terrainArt: {
            findUnique: vi.fn(
                async ({ where }: { where: { battleMapId: string } }) =>
                    terrains.get(where.battleMapId) ?? null
            ),
            create: vi.fn(
                async ({ data }: { data: { battleMapId: string } }) => {
                    terrains.set(data.battleMapId, data);

                    return data;
                }
            ),
        },
        battleScene: {
            findMany: vi.fn(async ({ where }: { where: { mapId: string } }) =>
                scenes.filter((s) => s.mapId === where.mapId)
            ),
            count: vi.fn(
                async ({ where }: { where: { mapId: string } }) =>
                    scenes.filter((s) => s.mapId === where.mapId).length
            ),
        },
        $queryRaw: vi.fn(async () => []),
        $executeRaw: vi.fn(async () => 0),
        $transaction: vi.fn(),
    };

    api.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
        fn(api)
    );

    return {
        api,
        maps,
        chunks,
        versions,
        scenes,
        arts,
        terrains,
        reset: () => {
            arts.clear();
            terrains.clear();
            maps.clear();
            chunks.length = 0;
            versions.length = 0;
            scenes.length = 0;
        },
    };
});

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => ({ prisma: db.api }));

const storage = vi.hoisted(() => ({
    resolve: vi.fn(
        async (bg: string | null) =>
            ({
                ok: true,
                background: bg?.startsWith('data:')
                    ? 'https://cdn.test/bg.webp'
                    : bg,
            }) as const
    ),
}));

vi.mock('@/lib/supabase/storage/battle-map-storage', () => ({
    BATTLE_MAPS_BUCKET: 'battle-maps',
    resolveMapBackgroundForPersistence: storage.resolve,
}));

const files = vi.hoisted(() => ({
    copy: vi.fn(),
    remove: vi.fn(),
    removeUnreferenced: vi.fn(),
}));

vi.mock('@/lib/supabase/storage/copy-object', () => ({ copyStorageObject: files.copy }));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: (campaignId: string, url: string) =>
        url.startsWith(`https://files.test/${campaignId}/`)
            ? url.slice('https://files.test/'.length)
            : null,
    removeBattleMapBackgroundFiles: files.remove,
    verifyBattleMapBackground: vi.fn(async () => 'valid'),
}));
vi.mock('@/lib/server/battle-maps/background-cleanup', async (original) => ({
    ...(await original<object>()),
    removeUnreferencedBackgrounds: files.removeUnreferenced,
}));

import { clearGeometryCache } from '../assemble';
import {
    clearArtBakedTx,
    cloneMap,
    createMap,
    deleteMap,
    getMap,
    getMapMeta,
    getPinnedGeometry,
    listMaps,
    saveMap,
    saveMapTx,
    withStoredBackground,
} from '../library-service';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import type { BattleMapConfig } from '@/types/battle/grid';

const input = (over: Partial<BattleMapInput> = {}): BattleMapInput => ({
    name: 'Crypt',
    map: { cols: 20, rows: 20, background: null, opacity: 0.5 },
    walls: ['0:0:e', '17:3:s'],
    bars: ['1:1:e'],
    ...over,
});

const SAVE_ID = 'first-save';

const SPAN = { backgroundCols: 20, backgroundRows: 20 };

const save = async (id: string, data: BattleMapInput & { expectedName?: string }) =>
    saveMap(id, {
        ...data,
        expectedVersion:
            data.expectedVersion ?? (await getMapMeta(id))?.version ?? 1,
    });

beforeEach(() => {
    db.reset();
    clearGeometryCache();
    vi.clearAllMocks();
});

describe('battle map library service', () => {
    it('create then get roundtrips header and edges', async () => {
        const brief = await createMap('c1', input());

        expect(brief.version).toBe(1);

        const map = await getMap(brief.id);

        expect(map?.campaignId).toBe('c1');
        expect(map?.map.cols).toBe(20);
        expect(map?.walls.sort()).toEqual(['0:0:e', '17:3:s']);
        expect(map?.bars).toEqual(['1:1:e']);
        expect(await listMaps('c1')).toHaveLength(1);
    });

    it('save bumps the version and replaces edges; an unpinned old version is pruned', async () => {
        const { id } = await createMap('c1', input());

        const saved = await save(id, input({ walls: ['2:2:e'], bars: [] }));

        expect(saved.version).toBe(2);
        expect((await getMap(id))?.walls).toEqual(['2:2:e']);
        expect(await getMap(id, 1)).toBeNull();
    });

    it('geometry save preserves tile layers on rows and in the new version snapshot', async () => {
        const { id } = await createMap('c1', input());

        const row = db.chunks.find((chunk) => chunk.mapId === id);

        if (!row) throw new Error('expected chunk row');

        row.tileLayers = { ground: 'r1:tiles' };

        const saved = await save(id, input({ walls: ['2:2:e'], bars: [] }));

        const persisted = db.chunks.find((chunk) => chunk.mapId === id);

        const version = db.versions.find(
            (snapshot) =>
                snapshot.mapId === id && snapshot.version === saved.version
        );

        expect(persisted?.tileLayers).toEqual({ ground: 'r1:tiles' });
        expect(
            (version?.payload as { tileLayers: unknown }).tileLayers
        ).toEqual({
            '0:0': { ground: 'r1:tiles' },
        });
    });

    it('save with a stale expectedVersion is a 409 conflict and writes nothing', async () => {
        const { id } = await createMap('c1', input());

        await save(id, input({ walls: ['2:2:e'], expectedVersion: 1 }));

        await expect(
            save(id, input({ walls: ['3:3:e'], expectedVersion: 1 }))
        ).rejects.toMatchObject({
            status: 409,
            message: 'errors.battleMapConflict',
        });
        expect((await getMap(id))?.walls).toEqual(['2:2:e']);

        const ok = await save(
            id,
            input({ walls: ['3:3:e'], expectedVersion: 2 })
        );

        expect(ok.version).toBe(3);
    });

    it('the same save sent again after a lost answer is not a conflict and makes no second version', async () => {
        const { id } = await createMap('c1', input());

        const sent = { ...input({ walls: ['2:2:e'] }), expectedVersion: 1, saveId: SAVE_ID };

        await saveMap(id, sent);

        expect((await saveMap(id, sent)).version).toBe(2);
        expect((await getMap(id))?.version).toBe(2);
        await expect(
            saveMap(id, { ...sent, saveId: 'another' })
        ).rejects.toMatchObject({ status: 409 });

        await saveMap(id, { ...input({ walls: ['3:3:e'] }), expectedVersion: 2 });
        await expect(saveMap(id, sent)).rejects.toMatchObject({ status: 409 });
    });

    it('the id of the save that made a version does not make an identical save a new one', async () => {
        const { id } = await createMap('c1', input());

        await saveMap(id, { ...input({ walls: ['2:2:e'] }), expectedVersion: 1, saveId: SAVE_ID });

        const again = await saveMap(id, {
            ...input({ walls: ['2:2:e'], name: 'Renamed' }),
            expectedVersion: 2,
            saveId: 'another',
        });

        expect(again).toMatchObject({ version: 2, name: 'Renamed' });
    });

    it('save without a matching expectedVersion is a conflict', async () => {
        const { id } = await createMap('c1', input());

        await expect(
            saveMap(id, { ...input(), expectedVersion: 7 })
        ).rejects.toMatchObject({ status: 409 });
    });

    it('create takes the per-campaign advisory lock before counting maps', async () => {
        await createMap('c1', input());

        expect(db.api.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
            db.api.battleMap.count.mock.invocationCallOrder[0]
        );
    });

    it('create beyond the per-campaign quota is a 403 plan limit', async () => {
        db.api.battleMap.count.mockResolvedValueOnce(MAP_LIMITS.maxPerCampaign);

        await expect(createMap('c1', input())).rejects.toMatchObject({
            status: 403,
            message: 'errors.planLimit',
            params: { limit: MAP_LIMITS.maxPerCampaign },
        });
        expect(db.api.battleMap.create).not.toHaveBeenCalled();
    });

    it('a concurrent save between read and write (count 0) is a conflict', async () => {
        const { id } = await createMap('c1', input());

        db.api.battleMap.updateMany.mockResolvedValueOnce({ count: 0 });

        await expect(
            save(id, input({ walls: ['2:2:e'] }))
        ).rejects.toMatchObject({ status: 409 });
    });

    it('a rename-only save keeps the version and the snapshot', async () => {
        const { id } = await createMap('c1', input());

        const saved = await save(id, input({ name: 'Renamed' }));

        expect(saved.version).toBe(1);
        expect(saved.name).toBe('Renamed');
        expect(db.versions).toHaveLength(1);
    });

    it('a rename made elsewhere is a conflict, though it made no version', async () => {
        const { id } = await createMap('c1', input());

        const opened = (await getMap(id))!.name;

        await save(id, { ...input({ name: 'Theirs' }), expectedName: opened });

        await expect(save(id, { ...input({ name: 'Mine' }), expectedName: opened })).rejects.toMatchObject({
            status: 409,
        });
        await expect(
            save(id, { ...input({ name: opened, walls: ['2:2:e'] }), expectedName: opened })
        ).rejects.toMatchObject({ status: 409 });

        // the same rename sent again, and a write that states no name
        await save(id, { ...input({ name: 'Theirs' }), expectedName: opened });
        await expect(save(id, input({ name: 'Third' }))).resolves.toMatchObject({ name: 'Third', version: 1 });
    });

    it('a stale current read never memoizes newer geometry under the old version', async () => {
        const { id } = await createMap('c1', input());

        const stale = { ...(db.maps.get(id) as Record<string, unknown>) };

        await save(id, input({ walls: ['2:2:e'], bars: [] }));

        db.api.battleMap.findUnique.mockResolvedValueOnce(stale);

        const read = await getMap(id);

        expect(read?.version).toBe(2);
        expect(read?.walls).toEqual(['2:2:e']);
        expect(await getMap(id, 1)).toBeNull();
        expect((await getMap(id, 2))?.walls).toEqual(['2:2:e']);
    });

    it('prune drops unreferenced old versions but keeps a pinned one', async () => {
        const { id } = await createMap('c1', input());

        db.scenes.push({ mapId: id, mapVersion: 1 });

        await save(id, input({ walls: ['2:2:e'] }));
        await save(id, input({ walls: ['3:3:e'] }));

        expect(db.versions.map((v) => v.version).sort()).toEqual([1, 3]);

        const pinned = await getMap(id, 1);

        expect(pinned?.walls.sort()).toEqual(['0:0:e', '17:3:s']);
        expect(pinned?.version).toBe(1);
        expect(await getMap(id, 2)).toBeNull();
    });

    it('a battle pinned to v1 keeps reading v1 after a save blocks an occupied cell', async () => {
        const { id } = await createMap('c1', input({ map: { cols: 20, rows: 20, background: null, opacity: 0.5 } }));

        db.scenes.push({ mapId: id, mapVersion: 1 });

        const occupied = '4:4';

        await save(
            id,
            input({ map: { cols: 20, rows: 20, background: null, opacity: 0.5, blocked: [occupied] } })
        );
        await save(
            id,
            input({ map: { cols: 20, rows: 20, background: null, opacity: 0.5, blocked: [occupied, '5:5'] } })
        );

        const pinned = await getMap(id, 1);

        expect(pinned?.version).toBe(1);
        expect(pinned?.map.blocked ?? []).not.toContain(occupied);
        expect((await getMap(id))?.map.blocked).toContain(occupied);
    });

    it('version beyond current is not found', async () => {
        const { id } = await createMap('c1', input());

        expect(await getMap(id, 9)).toBeNull();
        expect(await getMap('nope')).toBeNull();
    });

    it('delete refuses a map used by a battle', async () => {
        const { id } = await createMap('c1', input());

        db.scenes.push({ mapId: id, mapVersion: 1 });

        expect(await deleteMap(id)).toBe('in-use');
        expect(db.maps.has(id)).toBe(true);

        db.scenes.length = 0;

        expect(await deleteMap(id)).toBe('ok');
        expect(db.maps.has(id)).toBe(false);
    });

    it('delete checks usage and deletes inside one locked transaction', async () => {
        const { id } = await createMap('c1', input());

        db.api.$transaction.mockClear();

        await deleteMap(id);

        expect(db.api.$transaction).toHaveBeenCalledTimes(1);
        expect(db.api.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('getMapMeta reads ownership and version without geometry', async () => {
        const { id } = await createMap('c1', input());

        await save(id, input({ walls: ['2:2:e'] }));

        db.api.battleMapChunk.findMany.mockClear();

        expect(await getMapMeta(id)).toMatchObject({
            campaignId: 'c1',
            version: 2,
            cols: 20,
            rows: 20,
        });
        expect(await getMapMeta('nope')).toBeNull();
        expect(db.api.battleMapChunk.findMany).not.toHaveBeenCalled();
    });

    it('getPinnedGeometry serves a pinned version without reading the map row', async () => {
        const { id } = await createMap('c1', input());

        db.scenes.push({ mapId: id, mapVersion: 1 });

        await save(id, input({ walls: ['2:2:e'] }));

        db.api.battleMap.findUnique.mockClear();

        const geometry = await getPinnedGeometry(id, 1);

        expect(geometry?.walls.sort()).toEqual(['0:0:e', '17:3:s']);
        expect(await getPinnedGeometry(id, 1)).toBe(geometry);
        expect(await getPinnedGeometry(id, 2)).toMatchObject({
            walls: ['2:2:e'],
        });
        expect(await getPinnedGeometry(id, 9)).toBeNull();
        expect(db.api.battleMap.findUnique).not.toHaveBeenCalled();
    });

    it('clone copies content under a new id', async () => {
        const { id } = await createMap('c1', input());

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        const copy = await cloneMap(source, undefined);

        expect(copy.id).not.toBe(id);
        expect(copy.name).toBe('Crypt (copy)');
        expect((await getMap(copy.id))?.walls.sort()).toEqual([
            '0:0:e',
            '17:3:s',
        ]);
    });

    it('clone keeps the hex grid type', async () => {
        const { id } = await createMap(
            'c1',
            input({
                map: {
                    cols: 20,
                    rows: 20,
                    background: null,
                    opacity: 0.5,
                    gridType: 'hex',
                },
                walls: [],
                bars: [],
            })
        );

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        const copy = await cloneMap(source, undefined);

        expect((await getMap(copy.id))?.map.gridType).toBe('hex');
    });

    it('clone copies tile layers to the new rows and its first version snapshot, including tile-only chunks', async () => {
        const { id } = await createMap('c1', input());

        const row = db.chunks.find((chunk) => chunk.mapId === id);

        if (!row) throw new Error('expected chunk row');

        row.tileLayers = { ground: 'r1:tiles' };

        db.chunks.push({
            mapId: id,
            cx: 1,
            cy: 1,
            data: 'e',
            tileLayers: { objects: 'r1:obj' },
        });

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        const copy = await cloneMap(source, undefined);

        const rows = db.chunks.filter((chunk) => chunk.mapId === copy.id);

        expect(
            Object.fromEntries(
                rows.map((c) => [`${c.cx}:${c.cy}`, c.tileLayers])
            )
        ).toMatchObject({
            '0:0': { ground: 'r1:tiles' },
            '1:1': { objects: 'r1:obj' },
        });

        const version = db.versions.find((v) => v.mapId === copy.id);

        expect(
            (version?.payload as { tileLayers: unknown }).tileLayers
        ).toEqual({
            '0:0': { ground: 'r1:tiles' },
            '1:1': { objects: 'r1:obj' },
        });
        expect(
            db.chunks.find((c) => c.mapId === id && c.cx === 0)?.tileLayers
        ).toEqual({ ground: 'r1:tiles' });
    });

    it('a data-URL background is stored as a bucket URL, and re-saving that URL keeps the version', async () => {
        const stored = await withStoredBackground(
            input({
                map: {
                    cols: 20,
                    rows: 20,
                    background: 'data:image/png;base64,AAAA',
                    opacity: 0.5,
                },
            }),
            'c1'
        );

        expect(storage.resolve).toHaveBeenCalledTimes(1);
        expect(stored.map.background).toBe('https://cdn.test/bg.webp');

        const brief = await createMap('c1', stored);

        const again = await withStoredBackground(
            stored,
            'c1',
            stored.map.background
        );

        expect((await save(brief.id, again)).version).toBe(1);
    });

    describe('list thumbnails', () => {
        const BAKED =
            'https://abc.supabase.co/storage/v1/object/public/battle-maps/c1/baked.webp';

        it('exposes the baked art url only for maps that have one', async () => {
            const withArt = await createMap('c1', input({ name: 'Art' }));

            const plain = await createMap('c1', input({ name: 'Plain' }));

            const row = db.maps.get(withArt.id);

            if (row) row.art = { bakedUrl: BAKED };

            const rowPlain = db.maps.get(plain.id);

            if (rowPlain) rowPlain.art = null;

            const list = await listMaps('c1');

            expect(list.find((m) => m.id === withArt.id)?.thumbnailUrl).toBe(
                BAKED
            );
            expect(
                list.find((m) => m.id === plain.id)?.thumbnailUrl
            ).toBeNull();
        });

        it('prefers the terrain bake for the thumbnail', async () => {
            const { id } = await createMap('c1', input({ name: 'T' }));

            const row = db.maps.get(id);

            if (row) {
                row.art = { bakedUrl: BAKED };
                row.terrain = { bakedUrl: `${BAKED}?t`, animUrl: `${BAKED}?a` };
            }

            const brief = (await listMaps('c1')).find((m) => m.id === id);

            expect(brief?.thumbnailUrl).toBe(`${BAKED}?t`);
        });

        it('never exposes an art row that was not baked or an unsafe url', async () => {
            const a = await createMap('c1', input({ name: 'A' }));

            const b = await createMap('c1', input({ name: 'B' }));

            const rowA = db.maps.get(a.id);

            const rowB = db.maps.get(b.id);

            if (rowA) rowA.art = { bakedUrl: null };

            if (rowB) rowB.art = { bakedUrl: 'https://evil.example/x.png' };

            expect((await listMaps('c1')).map((m) => m.thumbnailUrl)).toEqual([
                null,
                null,
            ]);
        });
    });

    describe('artBaked flag', () => {
        const bakedInput = (background: string | null) =>
            input({
                map: { cols: 20, rows: 20, background, ...SPAN, opacity: 0.5 },
            });

        const headerOf = (id: string) =>
            db.maps.get(id)?.header as Partial<BattleMapConfig>;

        const seedBaked = async (doors?: BattleMapConfig['doors']) => {
            const sent = bakedInput('https://cdn.test/a.webp');

            const drawn = { ...sent, map: { ...sent.map, ...(doors && { doors }) } };

            const { id } = await createMap('c1', drawn);

            await db.api.$transaction((tx: unknown) =>
                saveMapTx(
                    tx as Parameters<typeof saveMapTx>[0],
                    id,
                    { ...drawn, expectedVersion: 1 },
                    { artBaked: true }
                )
            );

            return id;
        };

        it('sets the flag when saveMapTx gets artBaked: true', async () => {
            const id = await seedBaked();

            expect(headerOf(id).artBaked).toBe(true);
        });

        it('keeps the flag on a plain save with the same background', async () => {
            const id = await seedBaked();

            await save(id, { ...bakedInput('https://cdn.test/a.webp'), name: 'Vault' });

            expect(headerOf(id).artBaked).toBe(true);
        });

        it.each<[string, Partial<BattleMapInput>, Partial<BattleMapConfig>]>([
            ['more columns', {}, { cols: 26 }],
            ['fewer rows', {}, { rows: 18 }],
            ['a wall added', { walls: ['0:0:e', '17:3:s', '5:5:e'] }, {}],
            ['bars taken away', { bars: [] }, {}],
            ['a door added', {}, { doors: { '7:7:e': { open: false } } }],
        ])('%s: a picture that no longer shows the map is not baked, and is not stretched', async (_name, edges, map) => {
            const id = await seedBaked();

            const sent = bakedInput('https://cdn.test/a.webp');

            const { backgroundCols: _cols, backgroundRows: _rows, ...unscaled } = sent.map;

            await save(id, { ...sent, ...edges, map: { ...unscaled, ...map } as BattleMapInput['map'] });

            expect(headerOf(id).artBaked).toBeUndefined();
            expect(headerOf(id)).toMatchObject({ ...map, background: 'https://cdn.test/a.webp', ...SPAN });
        });

        it('an opened door is not in the picture, so the map stays baked', async () => {
            const id = await seedBaked({ '7:7:e': { open: false } });

            const sent = bakedInput('https://cdn.test/a.webp');

            await save(id, { ...sent, map: { ...sent.map, doors: { '7:7:e': { open: true } } } });

            expect(headerOf(id)).toMatchObject({ artBaked: true, doors: { '7:7:e': { open: true } } });
        });

        it('painted terrain holds no walls: it stays baked and on its cells', async () => {
            const { id } = await createMap('c1', bakedInput('https://cdn.test/a.webp'));

            await db.api.$transaction((tx: unknown) =>
                saveMapTx(
                    tx as Parameters<typeof saveMapTx>[0],
                    id,
                    { ...bakedInput('https://cdn.test/a.webp'), expectedVersion: 1 },
                    { artBaked: true, terrainBaked: true }
                )
            );

            await save(id, {
                ...bakedInput('https://cdn.test/a.webp'),
                walls: ['5:5:e'],
                map: { cols: 26, rows: 20, background: 'https://cdn.test/a.webp', opacity: 0.5 },
            });

            expect(headerOf(id)).toMatchObject({ cols: 26, artBaked: true, terrainBaked: true, ...SPAN });
        });

        it('a picture that is not baked keeps the scale it is sent with', async () => {
            const { id } = await createMap('c1', bakedInput('https://cdn.test/a.webp'));

            const sent = bakedInput('https://cdn.test/a.webp');

            await save(id, { ...sent, map: { ...sent.map, backgroundCols: 12.5 } });
            expect(headerOf(id).backgroundCols).toBe(12.5);
        });

        it('terrainBaked follows the bake: set by terrain bakes, kept on same background, dropped otherwise', async () => {
            const { id } = await createMap('c1', bakedInput('https://cdn.test/a.webp'));

            await db.api.$transaction((tx: unknown) =>
                saveMapTx(
                    tx as Parameters<typeof saveMapTx>[0],
                    id,
                    { ...bakedInput('https://cdn.test/a.webp'), expectedVersion: 1 },
                    { artBaked: true, terrainBaked: true }
                )
            );

            const flags = () => db.maps.get(id)?.header as { artBaked?: boolean; terrainBaked?: boolean };

            expect(flags().terrainBaked).toBe(true);

            await save(id, { ...bakedInput('https://cdn.test/a.webp'), walls: [] });

            expect(flags().terrainBaked).toBe(true);

            await save(id, { ...bakedInput('https://cdn.test/b.webp'), walls: [] });

            expect(flags().artBaked).toBeUndefined();
            expect(flags().terrainBaked).toBeUndefined();
        });

        it('a legacy art bake does not set terrainBaked', async () => {
            const id = await seedBaked();

            expect((db.maps.get(id)?.header as { terrainBaked?: boolean }).terrainBaked).toBeUndefined();
        });

        it('keeps terrainAnimUrl only while the map stays baked', async () => {
            const id = await seedBaked();

            const withAnim = (background: string) =>
                input({ map: { cols: 20, rows: 20, background, opacity: 0.5, terrainAnimUrl: 'https://cdn.test/anim.png' } });

            await save(id, withAnim('https://cdn.test/a.webp'));

            expect((db.maps.get(id)?.header as { terrainAnimUrl?: string }).terrainAnimUrl).toBe('https://cdn.test/anim.png');

            await save(id, withAnim('https://cdn.test/other.webp'));

            expect((db.maps.get(id)?.header as { terrainAnimUrl?: string }).terrainAnimUrl).toBeUndefined();
        });

        it('clearArtBakedTx drops the flag, bumps the version and snapshots', async () => {
            const id = await seedBaked();

            const before = db.maps.get(id)?.mapVersion as number;

            const clear = (expected: number) =>
                db.api.$transaction((tx: unknown) =>
                    clearArtBakedTx(tx as Parameters<typeof clearArtBakedTx>[0], id, expected)
                );

            await expect(clear(before - 1)).rejects.toMatchObject({ status: 409 });
            expect(headerOf(id).artBaked).toBe(true);

            expect(await clear(before)).toBe(before + 1);
            expect(await clear(before + 1)).toBe(before + 1);

            expect(headerOf(id).artBaked).toBeUndefined();
            expect(db.maps.get(id)?.mapVersion).toBe(before + 1);

            const snap = db.versions.find(
                (v) => v.mapId === id && v.version === before + 1
            );

            expect(snap).toBeDefined();
            expect(
                (snap?.payload as { header: { artBaked?: boolean } }).header
                    .artBaked
            ).toBeUndefined();
        });

        it('clearArtBakedTx also drops sightBlocked left by stamps', async () => {
            const { id } = await createMap('c1', input());

            db.maps.set(id, {
                ...(db.maps.get(id) as object),
                header: { cols: 10, rows: 10, sightBlocked: ['3:3'] },
            } as never);

            await db.api.$transaction((tx: unknown) =>
                clearArtBakedTx(tx as Parameters<typeof clearArtBakedTx>[0], id, 1)
            );

            expect(
                (db.maps.get(id)?.header as { sightBlocked?: string[] })
                    .sightBlocked
            ).toBeUndefined();
        });

        it('a plain save keeps sightBlocked only while the map has art or painted terrain', async () => {
            const withSight = (): BattleMapInput =>
                input({
                    map: {
                        cols: 20,
                        rows: 20,
                        background: null,
                        opacity: 0.5,
                        sightBlocked: ['3:3'],
                    },
                });

            const header = (id: string) =>
                db.maps.get(id)?.header as { sightBlocked?: string[] };

            const plain = await createMap('c1', input());

            await save(plain.id, withSight());
            expect(header(plain.id).sightBlocked).toBeUndefined();

            const arted = await createMap('c1', input());

            db.arts.set(arted.id, {
                mapId: arted.id,
                scene: { v: 1 },
            } as never);
            await save(arted.id, withSight());
            expect(header(arted.id).sightBlocked).toEqual(['3:3']);

            const painted = await createMap('c1', input());

            db.terrains.set(painted.id, { id: 't1', battleMapId: painted.id });
            await save(painted.id, withSight());
            expect(header(painted.id).sightBlocked).toEqual(['3:3']);
        });

        it('drops the flag when the background changes', async () => {
            const id = await seedBaked();

            await save(id, bakedInput('https://cdn.test/b.webp'));

            expect(headerOf(id).artBaked).toBeUndefined();
        });
    });

    it('clone copies the art row with scene version 1 and the baked url', async () => {
        const { id } = await createMap('c1', input());

        db.arts.set(id, {
            mapId: id,
            scene: { v: 1 },
            sceneVersion: 5,
            bakedUrl: 'https://cdn.test/a.webp',
            bakedSceneVersion: 5,
        });

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        const copy = await cloneMap(source, undefined);

        expect(db.arts.get(copy.id)).toMatchObject({
            scene: { v: 1 },
            sceneVersion: 1,
            bakedUrl: 'https://cdn.test/a.webp',
            bakedSceneVersion: 1,
        });
    });

    it('clone creates the art row inside the createMap transaction', async () => {
        const { id } = await createMap('c1', input());

        db.arts.set(id, { mapId: id, scene: { v: 1 }, bakedUrl: null });

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        let inTx = false;

        const seen: boolean[] = [];

        db.api.$transaction.mockImplementationOnce(
            async (fn: (tx: unknown) => unknown) => {
                inTx = true;

                try {
                    return await fn(db.api);
                } finally {
                    inTx = false;
                }
            }
        );

        db.api.battleMapArt.create.mockImplementationOnce(
            async ({ data }: { data: { mapId: string } }) => {
                seen.push(inTx);
                db.arts.set(data.mapId, data);

                return data;
            }
        );

        await cloneMap(source, undefined);

        expect(seen).toEqual([true]);
    });

    describe('painted terrain', () => {
        const file = (name: string) => `https://files.test/c1/${name}.png`;

        const paintedMap = async () => {
            const { id } = await createMap(
                'c1',
                input({
                    map: {
                        cols: 20,
                        rows: 20,
                        background: file('bg'),
                        opacity: 0.5,
                        artBaked: true,
                        terrainBaked: true,
                        terrainAnimUrl: file('anim'),
                    } as BattleMapInput['map'],
                })
            );

            const terrain = {
                id: 't1',
                battleMapId: id,
                scene: { v: 1, stamps: [], masks: [file('m0'), file('m1')] },
                sceneVersion: 7,
                bakedUrl: file('bg'),
                bakedSceneVersion: 6,
                animUrl: file('anim'),
            };

            db.terrains.set(id, terrain);

            const source = await getMap(id);

            if (!source) throw new Error('expected source map');

            return { id, source, terrain };
        };

        beforeEach(() => {
            files.copy.mockImplementation(
                async (_b: string, _from: string, to: string) => ({
                    ok: true,
                    url: `https://files.test/${to}`,
                })
            );
        });

        it('clone gets the scene with its own masks and animation file and shares the background', async () => {
            const { source } = await paintedMap();

            const copy = await cloneMap(source, undefined);

            const moved = new Map(
                files.copy.mock.calls.map(([, from, to]) => [
                    `https://files.test/${from}`,
                    `https://files.test/${to}`,
                ])
            );

            expect([...moved.keys()].toSorted()).toEqual(
                [file('anim'), file('m0'), file('m1')].toSorted()
            );
            expect(db.terrains.get(copy.id)).toEqual({
                battleMapId: copy.id,
                scene: {
                    v: 1,
                    stamps: [],
                    masks: [moved.get(file('m0')), moved.get(file('m1'))],
                },
                sceneVersion: 7,
                bakedUrl: file('bg'),
                bakedSceneVersion: 6,
                animUrl: moved.get(file('anim')),
            });

            const header = { terrainAnimUrl: moved.get(file('anim')) };

            expect(db.maps.get(copy.id)?.header).toMatchObject({
                ...header,
                background: file('bg'),
                terrainBaked: true,
            });
            expect(
                db.versions.find((v) => v.mapId === copy.id)?.payload
            ).toMatchObject({ header });
        });

        it('clone fails as a whole when a mask cannot be copied', async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});

            const { source } = await paintedMap();

            files.copy.mockImplementation(
                async (_b: string, from: string, to: string) =>
                    from.includes('m1')
                        ? { ok: false, message: 'gone' }
                        : { ok: true, url: `https://files.test/${to}` }
            );

            await expect(cloneMap(source, undefined)).rejects.toMatchObject({
                status: 503,
            });
            expect(db.maps.size).toBe(1);
            expect(files.remove.mock.calls[0][0]).toBe('c1');
            expect(files.remove.mock.calls[0][1]).toHaveLength(2);
        });

        it('clone removes the copied files when the map is not created', async () => {
            const { source } = await paintedMap();

            db.api.battleMap.create.mockRejectedValueOnce(new Error('db'));

            await expect(cloneMap(source, undefined)).rejects.toThrow('db');
            expect(files.remove.mock.calls[0][1]).toEqual(
                files.copy.mock.calls.map(
                    ([, , to]) => `https://files.test/${to}`
                )
            );
        });

        it('delete releases the masks and the animation files of the map and its versions', async () => {
            const { id, terrain } = await paintedMap();

            const row = db.maps.get(id);

            if (row) row.terrain = terrain;

            db.versions.push({
                mapId: id,
                version: 0,
                payload: {
                    header: {
                        background: file('old-bg'),
                        terrainAnimUrl: file('old-anim'),
                    },
                },
            });

            await deleteMap(id);

            const [campaignId, urls] = files.removeUnreferenced.mock.calls[0];

            expect(campaignId).toBe('c1');
            expect(new Set(urls.filter(Boolean))).toEqual(
                new Set(
                    ['bg', 'anim', 'm0', 'm1', 'old-bg', 'old-anim'].map(file)
                )
            );
        });
    });
});
