import { type Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

/** An in-memory bucket: no test here may reach the real Storage, which is shared with production. */
const bucket = vi.hoisted(() => ({ files: new Map<string, string>() }));

const BASE = vi.hoisted(
    () => 'https://files.test/storage/v1/object/public/battle-maps/'
);

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: {
            from: (name: string) => {
                const files =
                    name === 'battle-maps' ? bucket.files : new Map<string, string>();

                return {
                    list: async (prefix: string) => {
                        const paths = [...files.keys()];

                        const data = prefix
                            ? paths
                                  .filter((p) => p.startsWith(`${prefix}/`))
                                  .map((p) => ({
                                      id: p,
                                      name: p.slice(prefix.length + 1),
                                      created_at: files.get(p),
                                      updated_at: files.get(p),
                                  }))
                            : [...new Set(paths.map((p) => p.split('/')[0]))].map(
                                  (folder) => ({ id: null, name: folder })
                              );

                        return { data, error: null };
                    },
                    copy: async (from: string, to: string) => {
                        if (!files.has(from))
                            return { error: new Error('Object not found') };

                        files.set(to, new Date().toISOString());

                        return { error: null };
                    },
                    remove: async (paths: string[]) => {
                        for (const p of paths) files.delete(p);

                        return { error: null };
                    },
                    getPublicUrl: (p: string) => ({
                        data: { publicUrl: `${BASE}${p}` },
                    }),
                };
            },
        },
    }),
}));

import { removeUnreferencedBackgrounds } from '../background-cleanup';
import { cloneMap, deleteMap, getMap } from '../library-service';

import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/platform/upload-limits';
import { copyMaps } from '@/lib/server/content/copy/maps';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';
import { sweepOrphanUploads } from '@/lib/server/uploads/orphan-sweep';
import { initialRules } from '@/lib/utils/rules/initial-rules';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `mapfiles-${randomUUID()}`;

const src = `${marker}-src`;

const tgt = `${marker}-tgt`;

/** A campaign of another DM. */
const foreign = `${marker}-foreign`;

const CAMPAIGNS = [src, tgt, foreign];

const old = new Date(Date.now() - UPLOAD_ORPHAN_MIN_AGE_MS - 1000).toISOString();

const upload = (campaignId = src) => {
    const path = `${campaignId}/${randomUUID().replaceAll('-', '')}.png`;

    bucket.files.set(path, old);

    return `${BASE}${path}`;
};

const stored = (url: string) => bucket.files.has(url.slice(BASE.length));

const header = (extra: object = {}) => ({ cols: 8, rows: 8, ...extra });

const createMapRow = (extra: Partial<Prisma.BattleMapUncheckedCreateInput> = {}) =>
    raw.battleMap.create({
        data: {
            campaignId: src,
            name: 'Cave',
            cols: 8,
            rows: 8,
            header: header(),
            ...extra,
        },
    });

async function paintedMap() {
    const files = {
        background: upload(),
        anim: upload(),
        masks: [upload(), upload()],
    };

    const map = header({
        background: files.background,
        artBaked: true,
        terrainBaked: true,
        terrainAnimUrl: files.anim,
    });

    const row = await createMapRow({
        header: map,
        versions: {
            create: { version: 1, payload: { header: map, chunks: {} } },
        },
        terrain: {
            create: {
                scene: { v: 1, stamps: [], masks: files.masks },
                sceneVersion: 3,
                bakedUrl: files.background,
                bakedSceneVersion: 3,
                animUrl: files.anim,
            },
        },
    });

    return { id: row.id, files };
}

/** Every url the map row, its versions and its terrain hold. */
async function urlsOf(mapId: string) {
    const row = await raw.battleMap.findUniqueOrThrow({
        where: { id: mapId },
        include: { terrain: true, versions: true },
    });

    return [...new Set(JSON.stringify(row).match(/https:[^"]+/g))];
}

describe.skipIf(!isLocalDevDatabaseEnv())('battle map files (local DB)', () => {
    beforeAll(async () => {
        for (const id of [marker, foreign])
            await raw.user.create({
                data: {
                    id,
                    email: `${id}@example.invalid`,
                    displayName: marker,
                },
            });

        for (const id of CAMPAIGNS)
            await raw.campaign.create({
                data: {
                    id,
                    name: id,
                    kind: 'campaign',
                    dmUserId: id === foreign ? foreign : marker,
                    inviteCode: randomUUID(),
                    rules: initialRules({ key: 'dnd5e' }),
                } as never,
            });
    });

    beforeEach(() => {
        bucket.files.clear();
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://files.test');
        vi.stubEnv('UPLOAD_SWEEP_DELETE', 'true');
        vi.stubEnv('STORAGE_DELETE', 'true');
        vi.spyOn(console, 'info').mockImplementation(() => {});
    });

    afterEach(async () => {
        vi.unstubAllEnvs();

        for (const campaignId of CAMPAIGNS) {
            await raw.battleScene.deleteMany({ where: { campaignId } });
            await raw.battleMap.deleteMany({ where: { campaignId } });
            await raw.slideDeck.deleteMany({ where: { campaignId } });
            await raw.campaignShow.deleteMany({ where: { campaignId } });
            await raw.scenarioPage.deleteMany({ where: { campaignId } });
        }
    });

    afterAll(async () => {
        await raw.campaign.deleteMany({ where: { id: { in: CAMPAIGNS } } });
        await raw.user.deleteMany({ where: { id: { in: [marker, foreign] } } });
        await raw.$disconnect();
    });

    it('a clone keeps all its files after the source is deleted', async () => {
        const { id, files } = await paintedMap();

        const source = await getMap(id);

        if (!source) throw new Error('expected source map');

        const clone = await cloneMap(source);

        expect(await deleteMap(id)).toBe('ok');

        const urls = await urlsOf(clone.id);

        expect(urls).toHaveLength(4);
        expect(urls.filter((u) => !stored(u))).toEqual([]);
        expect(urls).toContain(files.background);
        expect([files.anim, ...files.masks].filter(stored)).toEqual([]);

        expect(await deleteMap(clone.id)).toBe('ok');
        expect([...bucket.files.keys()]).toEqual([]);
    });

    it('a copy in another campaign keeps all its files after the source is deleted', async () => {
        const { id } = await paintedMap();

        const { created } = await copyMaps({
            sourceCampaignId: src,
            targetCampaignId: tgt,
            ids: [id],
        });

        expect(await deleteMap(id)).toBe('ok');

        const urls = await urlsOf(created[0].id);

        expect(urls).toHaveLength(4);
        expect(urls.filter((u) => !stored(u))).toEqual([]);
        expect(bucket.files.size).toBe(4);
    });

    it('a copy whose mask is gone from Storage leaves neither a map nor files', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        const { id, files } = await paintedMap();

        bucket.files.delete(files.masks[1].slice(BASE.length));

        const { skipped } = await copyMaps({
            sourceCampaignId: src,
            targetCampaignId: tgt,
            ids: [id],
        });

        expect(skipped).toEqual([{ name: 'Cave', reason: 'file-failed' }]);
        expect(await raw.battleMap.count({ where: { campaignId: tgt } })).toBe(0);
        expect([...bucket.files.keys()].filter((p) => p.startsWith(tgt))).toEqual([]);
    });

    describe('a copy made before copies got their own animation file', () => {
        const oldCopy = (campaignId: string, animUrl: string) =>
            createMapRow({
                campaignId,
                header: header({ artBaked: true, terrainAnimUrl: animUrl }),
            });

        it('keeps the file when the source is deleted and releases it when it is deleted too', async () => {
            const { id, files } = await paintedMap();

            const copy = await oldCopy(tgt, files.anim);

            expect(await deleteMap(id)).toBe('ok');
            expect(stored(files.anim)).toBe(true);
            expect([files.background, ...files.masks].filter(stored)).toEqual([]);

            expect(await deleteMap(copy.id)).toBe('ok');
            expect(stored(files.anim)).toBe(false);
        });

        it('does not take the file from a source that still uses it', async () => {
            const { files } = await paintedMap();

            const copy = await oldCopy(tgt, files.anim);

            expect(await deleteMap(copy.id)).toBe('ok');
            expect(stored(files.anim)).toBe(true);
        });

        it('leaves a file in the folder of another DM to the nightly sweep', async () => {
            const anim = upload();

            const copy = await oldCopy(foreign, anim);

            expect(await deleteMap(copy.id)).toBe('ok');
            expect(stored(anim)).toBe(true);

            await sweepOrphanUploads();
            expect(stored(anim)).toBe(false);
        });

        it('only a deleted map may release a file of another campaign', async () => {
            const anim = upload();

            await removeUnreferencedBackgrounds(tgt, [anim]);

            expect(stored(anim)).toBe(true);
        });
    });

    type Use = (url: string, campaignId: string) => Promise<unknown>;

    const terrain = (campaignId: string, data: object) =>
        createMapRow({
            campaignId,
            terrain: { create: { scene: { v: 1, masks: [] }, ...data } },
        });

    const version = (campaignId: string, extra: object) =>
        createMapRow({
            campaignId,
            versions: {
                create: { version: 1, payload: { header: header(extra) } },
            },
        });

    const battle = (campaignId: string, data: object) =>
        raw.battleScene.create({
            data: { campaignId, name: marker, ...data },
        });

    const mapPlaces: Record<string, Use> = {
        'map background': (url, campaignId) =>
            createMapRow({ campaignId, header: header({ background: url }) }),
        'map animation': (url, campaignId) =>
            createMapRow({ campaignId, header: header({ terrainAnimUrl: url }) }),
        'version background': (url, id) => version(id, { background: url }),
        'version animation': (url, id) => version(id, { terrainAnimUrl: url }),
        'terrain mask': (url, id) =>
            terrain(id, { scene: { v: 1, masks: [upload(), url] } }),
        'terrain bake': (url, id) => terrain(id, { bakedUrl: url }),
        'terrain animation': (url, id) => terrain(id, { animUrl: url }),
        'art bake': (url, campaignId) =>
            createMapRow({
                campaignId,
                art: { create: { scene: {}, bakedUrl: url } },
            }),
        'battle background': (url, id) => battle(id, { map: { background: url } }),
        'battle animation': (url, id) =>
            battle(id, { map: { terrainAnimUrl: url } }),
        'battle plan': (url, id) =>
            battle(id, {
                plan: { triggers: [{ actions: [{ type: 'background', url }] }] },
            }),
        slide: (url, campaignId) =>
            raw.slideDeck.create({
                data: {
                    campaignId,
                    title: marker,
                    slides: [{ id: 's', imageUrl: url }],
                },
            }),
        'live show': (url, campaignId) =>
            raw.campaignShow.create({
                data: { campaignId, slide: { id: 's', imageUrl: url } },
            }),
        'scenario cover': (url, campaignId) =>
            raw.scenarioPage.create({
                data: {
                    campaignId,
                    kind: 'scene',
                    title: marker,
                    content: { cover: { url }, legend: [], sections: [] },
                },
            }),
    };

    it.each(
        Object.entries(mapPlaces).flatMap(([place, use]) => [
            { place, use, where: 'its campaign', campaignId: src },
            { place, use, where: 'another campaign', campaignId: foreign },
        ])
    )(
        'neither the immediate cleanup nor the nightly sweep takes a file used as $place in $where',
        async ({ use, campaignId }) => {
            const [used, unused, orphan] = [upload(), upload(), upload()];

            await use(used, campaignId);

            await removeUnreferencedBackgrounds(src, [used, unused]);
            expect([used, unused, orphan].map(stored)).toEqual([true, false, true]);

            await sweepOrphanUploads();
            expect([used, orphan].map(stored)).toEqual([true, false]);
        }
    );

    it('the nightly sweep keeps files used by battle snapshots, slides and maps of other campaigns', async () => {
        const [inSnapshot, inSlide, inOtherCampaign, orphan] = Array.from(
            { length: 4 },
            () => upload()
        );

        await battle(src, {
            battleSnapshots: {
                create: { seq: 1, state: { map: { background: inSnapshot } } },
            },
        });
        await raw.slideDeck.create({
            data: { campaignId: src, title: marker, slides: [{ url: inSlide }] },
        });
        await createMapRow({
            campaignId: tgt,
            header: header({ terrainAnimUrl: inOtherCampaign }),
        });

        expect(await sweepOrphanUploads()).toMatchObject({ orphans: 1, deleted: 1 });
        expect([inSnapshot, inSlide, inOtherCampaign].filter(stored)).toHaveLength(3);
        expect(stored(orphan)).toBe(false);
    });
});
