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

import { UPLOAD_ORPHAN_MIN_AGE_MS } from '@/lib/constants/upload-limits';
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
        await raw.user.create({
            data: {
                id: marker,
                email: `${marker}@example.invalid`,
                displayName: marker,
            },
        });

        for (const id of [src, tgt])
            await raw.campaign.create({
                data: {
                    id,
                    name: id,
                    kind: 'campaign',
                    dmUserId: marker,
                    inviteCode: randomUUID(),
                    rules: initialRules({ key: 'dnd5e' }),
                } as never,
            });
    });

    beforeEach(() => {
        bucket.files.clear();
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://files.test');
        vi.stubEnv('UPLOAD_SWEEP_DELETE', 'true');
        vi.spyOn(console, 'info').mockImplementation(() => {});
    });

    afterEach(async () => {
        vi.unstubAllEnvs();

        for (const campaignId of [src, tgt]) {
            await raw.battleScene.deleteMany({ where: { campaignId } });
            await raw.battleMap.deleteMany({ where: { campaignId } });
            await raw.slideDeck.deleteMany({ where: { campaignId } });
        }
    });

    afterAll(async () => {
        await raw.campaign.deleteMany({ where: { id: { in: [src, tgt] } } });
        await raw.user.deleteMany({ where: { id: marker } });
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

    const terrain = (data: object) =>
        createMapRow({
            terrain: { create: { scene: { v: 1, masks: [] }, ...data } },
        });

    const version = (extra: object) =>
        createMapRow({
            versions: {
                create: { version: 1, payload: { header: header(extra) } },
            },
        });

    const battle = (data: object) =>
        raw.battleScene.create({
            data: { campaignId: src, name: marker, ...data },
        });

    const mapPlaces: Record<string, (url: string) => Promise<unknown>> = {
        'map background': (url) =>
            createMapRow({ header: header({ background: url }) }),
        'map animation': (url) =>
            createMapRow({ header: header({ terrainAnimUrl: url }) }),
        'version background': (url) => version({ background: url }),
        'version animation': (url) => version({ terrainAnimUrl: url }),
        'terrain mask': (url) =>
            terrain({ scene: { v: 1, masks: [upload(), url] } }),
        'terrain bake': (url) => terrain({ bakedUrl: url }),
        'terrain animation': (url) => terrain({ animUrl: url }),
        'art bake': (url) =>
            createMapRow({ art: { create: { scene: {}, bakedUrl: url } } }),
        'battle background': (url) => battle({ map: { background: url } }),
        'battle animation': (url) => battle({ map: { terrainAnimUrl: url } }),
        'battle plan': (url) =>
            battle({
                plan: { triggers: [{ actions: [{ type: 'background', url }] }] },
            }),
    };

    it.each(Object.entries(mapPlaces))(
        'neither the immediate cleanup nor the nightly sweep takes a file used as %s',
        async (_place, use) => {
            const [used, unused, orphan] = [upload(), upload(), upload()];

            await use(used);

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

        await battle({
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
