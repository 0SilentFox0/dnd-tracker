import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { assertKnownMasks } from '@/lib/server/terrain/mask-guard';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/lib/server/world/world-events', () => ({ publishWorldChanged: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({
        storage: { from: () => ({ exists: async (path: string) => ({ data: !path.includes('dead') }) }) },
    }),
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedTerrainMaskPath: (_campaignId: string, url: string) => url,
    removeTerrainMaskFiles: vi.fn(),
    removeWorldMapFiles: vi.fn(),
}));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: (_campaignId: string, url: string) => url,
    removeBattleMapBackgroundFiles: vi.fn(),
}));

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `masks-${randomUUID()}`;

const id = (name: string) => `${marker}-${name}`;

const save = (masks: string[], expectedSceneVersion: number) => ({ scene: { masks }, expectedSceneVersion });

const refused = { status: 422 };

describe.skipIf(!isLocalDevDatabaseEnv())('assertKnownMasks (local DB)', () => {
    beforeAll(async () => {
        await raw.user.create({
            data: { id: marker, email: `${marker}@example.invalid`, displayName: marker },
        });
        await raw.campaign.create({
            data: { id: marker, name: marker, dmUserId: marker, inviteCode: marker },
        });

        // a campaign has one root map, the rest hang on its markers
        for (const name of ['w1', 'w2', 'w3'])
            await raw.worldMap.create({
                data: {
                    id: id(name),
                    campaign: { connect: { id: marker } },
                    name,
                    imageUrl: name,
                    width: 1,
                    height: 1,
                    ...(name !== 'w1' && {
                        parentMarker: {
                            create: { mapId: id('w1'), kind: 'point', x: 0, y: 0, name },
                        },
                    }),
                },
            });

        for (const name of ['b1', 'b2'])
            await raw.battleMap.create({
                data: {
                    id: id(name),
                    campaignId: marker,
                    name,
                    cols: 2,
                    rows: 2,
                    header: { background: `${name}-background`, terrainAnimUrl: `${name}-anim` },
                },
            });

        await raw.terrainArt.createMany({
            data: [
                { worldMapId: id('w1'), scene: { masks: ['w1-a', 'w1-b'] }, sceneVersion: 3, animUrl: 'w1-anim' },
                { worldMapId: id('w2'), scene: { masks: ['w2-a'] }, sceneVersion: 1, animUrl: 'w2-anim' },
                { battleMapId: id('b1'), scene: { masks: ['b1-a'] }, sceneVersion: 2 },
                { battleMapId: id('b2'), scene: { masks: ['b2-a'] }, sceneVersion: 1 },
            ],
        });
    });

    afterAll(async () => {
        await raw.campaign.deleteMany({ where: { id: marker } });
        await raw.user.deleteMany({ where: { id: marker } });
        await raw.$disconnect();
    });

    const world = { worldMapId: id('w1') };

    const battle = { battleMapId: id('b1') };

    it('accepts stored masks and fresh uploads', async () => {
        await assertKnownMasks(world, save(['w1-b', 'fresh', 'fresh'], 3));
        await assertKnownMasks({ worldMapId: id('w3') }, save(['fresh'], 0));
        await assertKnownMasks(battle, save(['b1-a', 'fresh'], 2));
    });

    it.each(['w2-a', 'w2-anim', 'w1-anim', 'dead'])('refuses %s on a world map', async (url) => {
        await expect(assertKnownMasks(world, save(['w1-a', url], 3))).rejects.toMatchObject(refused);
    });

    it.each(['b2-a', 'b2-background', 'b1-anim', 'dead'])('refuses %s on a battle map', async (url) => {
        await expect(assertKnownMasks(battle, save(['b1-a', url], 2))).rejects.toMatchObject(refused);
    });

    it('answers 409 for another version and 404 for a missing map', async () => {
        await expect(assertKnownMasks(world, save(['dead'], 2))).rejects.toMatchObject({ status: 409 });
        await expect(assertKnownMasks({ worldMapId: id('none') }, save([], 0))).rejects.toMatchObject({ status: 404 });
    });
});
