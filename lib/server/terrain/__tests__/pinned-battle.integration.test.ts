import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/** No test here may reach the real Storage, which is shared with production. */
const removed = vi.hoisted(() => new Set<string>());

vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: {
            from: () => ({
                remove: async (paths: string[]) => {
                    for (const path of paths) removed.add(path);

                    return { error: null };
                },
            }),
        },
    }),
}));

vi.mock('next/server', async (original) => ({
    ...(await original<typeof import('next/server')>()),
    after: (task: () => unknown) => void task(),
}));

import { bakeTerrain, saveBattleTerrain } from '../art-service';

import { createMap, getMap } from '@/lib/server/battle-maps/library-service';
import { isLocalDevDatabaseEnv, singleConnectionDatabaseUrl } from '@/lib/server/test-support/local-db';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import { fromMap } from '@/lib/utils/terrain/convert/from-map';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `pinned-${randomUUID()}`;

const pathOf = () => `${marker}/${randomUUID().replaceAll('-', '')}.webp`;

const urlOf = (path: string) => `https://files.test/storage/v1/object/public/battle-maps/${path}`;

const DIMS = { cols: 4, rows: 4, grid: 'square' as const };

describe.skipIf(!isLocalDevDatabaseEnv())('a battle on a map that is painted later (local DB)', () => {
    beforeAll(async () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://files.test');
        vi.stubEnv('STORAGE_DELETE', 'true');
        await raw.user.create({ data: { id: marker, email: `${marker}@example.invalid`, displayName: marker } });
        await raw.campaign.create({ data: { id: marker, name: marker, dmUserId: marker, inviteCode: marker } });
    });

    afterAll(async () => {
        vi.unstubAllEnvs();
        await raw.campaign.deleteMany({ where: { id: marker } });
        await raw.user.deleteMany({ where: { id: marker } });
        await raw.$disconnect();
    });

    it('keeps the picture and the walls it started with, and the map keeps its walls in the painter', async () => {
        const [picture, baked] = [pathOf(), pathOf()];

        const map = { cols: 4, rows: 4, background: urlOf(picture), opacity: 1 };

        const { id } = await createMap(marker, { name: 'Cave', map, walls: ['0:0:e'], bars: [] });

        await raw.battleScene.create({
            data: { campaignId: marker, name: 'Old fight', status: 'active', mapId: id, mapVersion: 1 },
        });

        // the stored row and not getMap(id, 1): that one answers from a cache once it was read
        const pinned = () => raw.battleMapVersion.findFirst({ where: { mapId: id, version: 1 } });

        const before = await pinned();

        const source = { ...map, walls: ['0:0:e'], bars: [] };

        const { scene, masks } = fromMap(source, DIMS);

        const save = buildBattleTerrainSave({
            save: { name: 'Cave', map, walls: ['0:0:e'], bars: [], expectedVersion: 1 },
            scene,
            masks,
        });

        await saveBattleTerrain(id, { scene: { ...scene, masks: [] }, expectedSceneVersion: 0, save });
        await bakeTerrain({ battleMapId: id }, { sceneVersion: 1, bakedUrl: urlOf(baked), width: 64, height: 64 });

        expect(before).not.toBeNull();
        expect(await pinned()).toEqual(before);
        expect((await getMap(id, 1))?.map.background).toBe(urlOf(picture));
        expect((await getMap(id))?.map.background).toBe(urlOf(baked));
        expect((await getMap(id))?.walls).toEqual(['0:0:e']);
        expect(removed.has(picture)).toBe(false);
    });
});
