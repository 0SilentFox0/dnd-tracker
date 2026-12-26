import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    executeRaw: vi.fn(),
    maxSide: vi.fn(),
    copyObject: vi.fn(),
    removeFiles: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => {
    const battleMap = {
        findMany: h.findMany,
        count: h.count,
        create: h.create,
    };

    return {
        prisma: {
            battleMap,
            $transaction: (fn: (tx: unknown) => unknown) =>
                fn({ battleMap, $executeRaw: h.executeRaw }),
        },
    };
});
vi.mock('@/lib/server/battle-maps/campaign-limits', () => ({
    campaignMapMaxSide: h.maxSide,
}));
vi.mock('@/lib/supabase/storage/copy-object', () => ({
    copyStorageObject: h.copyObject,
}));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: (campaign: string, url: string) =>
        url.includes(`/${campaign}/`) ? url.slice(url.indexOf(campaign)) : null,
    removeBattleMapBackgroundFiles: h.removeFiles,
}));

import { copyMaps } from '@/lib/server/content/copy/maps';

const BG = 'https://x.test/storage/battle-maps/src/aaaa.png';

const source = (over: Record<string, unknown> = {}) => ({
    id: 'm1',
    name: 'Cave',
    cols: 10,
    rows: 8,
    header: { cols: 10, rows: 8, background: BG },
    chunks: [
        { mapId: 'm1', cx: 0, cy: 0, data: 'AAA', tileLayers: null },
        { mapId: 'm1', cx: 1, cy: 0, data: 'BBB', tileLayers: { floor: 'x' } },
    ],
    ...over,
});

const run = (dryRun?: boolean) =>
    copyMaps({
        sourceCampaignId: 'src',
        targetCampaignId: 'tgt',
        ids: ['m1'],
        dryRun,
    });

const setup = (sources: unknown[], existing: { name: string }[] = []) => {
    h.findMany.mockResolvedValueOnce(sources).mockResolvedValueOnce(existing);
};

beforeEach(() => {
    vi.resetAllMocks();
    h.maxSide.mockResolvedValue(60);
    h.count.mockResolvedValue(0);
    h.copyObject.mockImplementation(async (_b: string, _f: string, to: string) => ({
        ok: true,
        url: `https://x.test/storage/battle-maps/${to}`,
    }));
    h.create.mockResolvedValue({ id: 'new1' });
});

describe('copyMaps', () => {
    it('builds the new url from the public-url helper, not by replacing a percent-encoded legacy path', async () => {
        setup([
            source({
                header: {
                    cols: 10,
                    rows: 8,
                    background:
                        'https://x.test/storage/battle-maps/src/a%20b.png',
                },
            }),
        ]);

        await run();

        const to = h.copyObject.mock.calls[0][2];

        expect(h.create.mock.calls[0][0].data.header.background).toBe(
            `https://x.test/storage/battle-maps/${to}`
        );
    });

    it('keeps the hex grid type in the copied header', async () => {
        setup([
            source({
                header: { cols: 10, rows: 8, background: BG, gridType: 'hex' },
            }),
        ]);

        await run();

        expect(h.create.mock.calls[0][0].data.header.gridType).toBe('hex');
    });

    it('copies chunks 1:1 with version 1 and a new background path in the target', async () => {
        setup([source()]);

        const result = await run();

        expect(result).toEqual({
            created: [{ id: 'new1', name: 'Cave' }],
            skipped: [],
        });

        const [from, to] = h.copyObject.mock.calls[0].slice(1);

        expect(from).toBe('src/aaaa.png');
        expect(to).toMatch(/^tgt\/[a-f0-9]{32}\.png$/);

        const data = h.create.mock.calls[0][0].data;

        expect(data.campaignId).toBe('tgt');
        expect(data.mapVersion).toBe(1);
        expect(data.versions).toBeUndefined();
        expect(data.header.background).toBe(
            `https://x.test/storage/battle-maps/${to}`
        );
        expect(data.chunks.create).toEqual([
            { cx: 0, cy: 0, data: 'AAA' },
            { cx: 1, cy: 0, data: 'BBB', tileLayers: { floor: 'x' } },
        ]);
    });

    it('keeps a background that is not a source-owned file', async () => {
        setup([
            source({
                header: {
                    cols: 10,
                    rows: 8,
                    background: '/battle-maps/a.webp',
                },
            }),
        ]);

        await run();

        expect(h.copyObject).not.toHaveBeenCalled();
        expect(h.create.mock.calls[0][0].data.header.background).toBe(
            '/battle-maps/a.webp'
        );
    });

    it('skips a name that already exists, normalized', async () => {
        setup([source()], [{ name: '  cave ' }]);

        const result = await run();

        expect(result.skipped).toEqual([{ name: 'Cave', reason: 'exists' }]);
        expect(h.copyObject).not.toHaveBeenCalled();
        expect(h.create).not.toHaveBeenCalled();
    });

    it('skips by limit: count and side', async () => {
        h.count.mockResolvedValue(100);
        setup([source()]);

        expect((await run()).skipped).toEqual([
            { name: 'Cave', reason: 'limit' },
        ]);

        h.count.mockResolvedValue(0);
        h.maxSide.mockResolvedValue(8);
        setup([source()]);

        expect((await run()).skipped).toEqual([
            { name: 'Cave', reason: 'limit' },
        ]);
        expect(h.copyObject).not.toHaveBeenCalled();
    });

    it('a failed file copy gives file-failed and no row', async () => {
        h.copyObject.mockResolvedValue({ ok: false, message: 'x' });
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        setup([source()]);

        const result = await run();

        expect(result.skipped).toEqual([
            { name: 'Cave', reason: 'file-failed' },
        ]);
        expect(h.create).not.toHaveBeenCalled();
    });

    it('a row failure removes the file, skips that map and continues', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        h.removeFiles.mockRejectedValue(new Error('cleanup'));
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        h.create
            .mockRejectedValueOnce(new Error('db'))
            .mockResolvedValueOnce({ id: 'new2' });
        setup([
            source(),
            source({ id: 'm2', name: 'Keep', header: { cols: 10, rows: 8 } }),
        ]);

        const result = await copyMaps({
            sourceCampaignId: 'src',
            targetCampaignId: 'tgt',
            ids: ['m1', 'm2'],
        });

        const to = h.copyObject.mock.calls[0][2];

        expect(h.removeFiles).toHaveBeenCalledWith('tgt', [
            `https://x.test/storage/battle-maps/${to}`,
        ]);
        expect(result).toEqual({
            created: [{ id: 'new2', name: 'Keep' }],
            skipped: [{ name: 'Cave', reason: 'error' }],
        });
    });

    it('reports requested ids missing from the source campaign as not-found', async () => {
        setup([]);

        const result = await copyMaps({
            sourceCampaignId: 'src',
            targetCampaignId: 'tgt',
            ids: ['foreign-id'],
        });

        expect(h.findMany.mock.calls[0][0].where).toMatchObject({
            campaignId: 'src',
        });
        expect(result.skipped).toEqual([
            { name: 'foreign-id', reason: 'not-found' },
        ]);
    });

    it('rejects a background with an unknown extension as file-failed', async () => {
        setup([
            source({
                header: { cols: 10, rows: 8, background: `${BG}.exe` },
            }),
        ]);

        expect((await run()).skipped[0].reason).toBe('file-failed');
        expect(h.copyObject).not.toHaveBeenCalled();
    });

    it('a limit hit inside the transaction removes the file', async () => {
        h.count.mockResolvedValueOnce(0).mockResolvedValueOnce(100);
        setup([source()]);

        const result = await run();

        expect(result.skipped[0].reason).toBe('limit');
        expect(h.removeFiles).toHaveBeenCalledTimes(1);
    });

    it('dry run writes and copies nothing', async () => {
        setup([source()]);

        const result = await run(true);

        expect(result.created).toEqual([{ id: '', name: 'Cave' }]);
        expect(h.copyObject).not.toHaveBeenCalled();
        expect(h.create).not.toHaveBeenCalled();
    });

    it('copies the art scene and re-points bakedUrl to the copied background', async () => {
        setup([
            source({
                art: { scene: { v: 1 }, sceneVersion: 4, bakedUrl: BG },
            }),
        ]);

        await run();

        const { art } = h.create.mock.calls[0][0].data;

        expect(art.create).toMatchObject({
            scene: { v: 1 },
            sceneVersion: 1,
            bakedSceneVersion: 1,
        });
        expect(art.create.bakedUrl).toBe(
            h.create.mock.calls[0][0].data.header.background
        );
    });

    describe('painted terrain', () => {
        const url = (name: string) =>
            `https://x.test/storage/battle-maps/src/${name}.png`;

        const painted = () =>
            source({
                header: {
                    cols: 10,
                    rows: 8,
                    background: BG,
                    artBaked: true,
                    terrainBaked: true,
                    terrainAnimUrl: url('anim'),
                },
                terrain: {
                    id: 't1',
                    battleMapId: 'm1',
                    worldMapId: null,
                    scene: { v: 1, stamps: [], masks: [url('m0'), url('m1')] },
                    sceneVersion: 7,
                    bakedUrl: BG,
                    bakedSceneVersion: 6,
                    animUrl: url('anim'),
                },
            });

        it('copies the scene with its own mask and animation files', async () => {
            setup([painted()]);

            expect((await run()).skipped).toEqual([]);

            const moved = new Map(
                h.copyObject.mock.calls.map(([, from, to]) => [
                    `https://x.test/storage/battle-maps/${from}`,
                    `https://x.test/storage/battle-maps/${to}`,
                ])
            );

            expect([...moved.keys()].toSorted()).toEqual(
                [BG, url('anim'), url('m0'), url('m1')].toSorted()
            );

            const { header, terrain } = h.create.mock.calls[0][0].data;

            expect(header).toMatchObject({
                background: moved.get(BG),
                terrainAnimUrl: moved.get(url('anim')),
                terrainBaked: true,
            });
            expect(terrain.create).toEqual({
                scene: {
                    v: 1,
                    stamps: [],
                    masks: [moved.get(url('m0')), moved.get(url('m1'))],
                },
                sceneVersion: 7,
                bakedUrl: moved.get(BG),
                bakedSceneVersion: 6,
                animUrl: moved.get(url('anim')),
            });
            expect(
                JSON.stringify(h.create.mock.calls[0][0].data)
            ).not.toContain('/src/');
        });

        it('one failed mask fails the map and removes the files already copied', async () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            h.copyObject.mockImplementation(
                async (_b: string, from: string, to: string) =>
                    from.includes('m1')
                        ? { ok: false, message: 'gone' }
                        : { ok: true, url: `https://x.test/${to}` }
            );
            setup([painted()]);

            expect((await run()).skipped).toEqual([
                { name: 'Cave', reason: 'file-failed' },
            ]);
            expect(h.create).not.toHaveBeenCalled();

            const copied = h.copyObject.mock.calls
                .filter(([, from]) => !from.includes('m1'))
                .map(([, , to]) => `https://x.test/${to}`);

            expect(copied).toHaveLength(3);
            expect(h.removeFiles).toHaveBeenCalledExactlyOnceWith(
                'tgt',
                expect.arrayContaining(copied)
            );
        });

        it('a row failure removes every copied file', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            h.create.mockRejectedValue(new Error('db'));
            setup([painted()]);

            expect((await run()).skipped[0].reason).toBe('error');
            expect(h.removeFiles.mock.calls[0][1]).toHaveLength(4);
        });

        it('keeps an animation file that is not of the source campaign as it is', async () => {
            const foreign = 'https://x.test/storage/battle-maps/other/a.png';

            setup([
                source({
                    header: {
                        cols: 10,
                        rows: 8,
                        background: BG,
                        terrainAnimUrl: foreign,
                    },
                }),
            ]);

            await run();

            const { header, terrain } = h.create.mock.calls[0][0].data;

            expect(header.terrainAnimUrl).toBe(foreign);
            expect(terrain).toBeUndefined();
            expect(h.copyObject).toHaveBeenCalledOnce();
        });
    });

    it('drops bakedUrl when it no longer matches the background', async () => {
        setup([
            source({
                art: {
                    scene: { v: 1 },
                    sceneVersion: 4,
                    bakedUrl: 'https://x.test/old.png',
                },
            }),
        ]);

        await run();

        expect(h.create.mock.calls[0][0].data.art.create).toMatchObject({
            bakedUrl: null,
            bakedSceneVersion: null,
        });
    });
});
