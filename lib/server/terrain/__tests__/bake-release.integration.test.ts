import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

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

vi.mock('@/lib/server/world/world-events', () => ({ publishWorldChanged: vi.fn() }));

import { bakeTerrain } from '../art-service';

import { TERRAIN_MASK_UPLOAD_PREFIX } from '@/lib/constants/campaign/world';
import type { TerrainOwner } from '@/lib/server/terrain/owner';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `bake-${randomUUID()}`;

const pathOf = (name: string) => `${marker}/${name}.webp`;

const url = (bucket: 'battle-maps' | 'world-maps', name: string) =>
    `https://files.test/storage/v1/object/public/${bucket}/${pathOf(name)}`;

const uuid = () => randomUUID().replaceAll('-', '');

const bake = (bakedUrl: string) => ({ sceneVersion: 1, bakedUrl, width: 2, height: 2 });

const terrain = (bakedUrl: string) => ({
    create: { scene: { masks: [] }, sceneVersion: 1, bakedUrl, bakedSceneVersion: 1 },
});

describe.skipIf(!isLocalDevDatabaseEnv())('bakeTerrain releases the previous bake (local DB)', () => {
    beforeAll(async () => {
        await raw.user.create({
            data: { id: marker, email: `${marker}@example.invalid`, displayName: marker },
        });
        await raw.campaign.create({
            data: { id: marker, name: marker, dmUserId: marker, inviteCode: marker },
        });
    });

    beforeEach(() => {
        removed.clear();
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://files.test');
        vi.stubEnv('STORAGE_DELETE', 'true');
    });

    afterAll(async () => {
        vi.unstubAllEnvs();
        await raw.campaign.deleteMany({ where: { id: marker } });
        await raw.user.deleteMany({ where: { id: marker } });
        await raw.$disconnect();
    });

    const battleMap = async (background: string, bakedUrl?: string) => {
        const header = { cols: 2, rows: 2, background };

        const { id } = await raw.battleMap.create({
            data: {
                campaignId: marker,
                name: 'Cave',
                cols: 2,
                rows: 2,
                header,
                versions: { create: { version: 1, payload: { header, chunks: {} } } },
                ...(bakedUrl && { terrain: terrain(bakedUrl) }),
            },
        });

        return id;
    };

    it.each([
        ['removes the file nothing uses', false],
        ['keeps the file another map shows', true],
    ])('battle map: %s', async (_name, shared) => {
        const [older, current, next] = [uuid(), uuid(), uuid()];

        const battleMapId = await battleMap(url('battle-maps', current), url('battle-maps', older));

        if (shared) await battleMap(url('battle-maps', older));

        await bakeTerrain({ battleMapId }, bake(url('battle-maps', next)));

        expect(removed.has(pathOf(older))).toBe(!shared);
        expect(removed.has(pathOf(next))).toBe(false);
    });

    it.each([
        ['removes the file nothing uses', false],
        ['keeps the file a layer shows', true],
    ])('world map: %s', async (_name, shared) => {
        const [older, current, next] = [uuid(), uuid(), uuid()];

        await raw.worldMap.deleteMany({ where: { campaignId: marker } });

        const { id } = await raw.worldMap.create({
            data: {
                campaignId: marker,
                name: 'World',
                imageUrl: url('world-maps', current),
                width: 1,
                height: 1,
                terrain: terrain(url('world-maps', older)),
            },
        });

        if (shared)
            await raw.worldLayer.create({
                data: { mapId: id, name: 'Old', imageUrl: url('world-maps', older) },
            });

        await bakeTerrain({ worldMapId: id }, bake(url('world-maps', next)));

        await vi.waitFor(() => expect(removed.has(pathOf(current))).toBe(true));

        expect(removed.has(pathOf(older))).toBe(!shared);
        expect(removed.has(pathOf(next))).toBe(false);
    });

    describe('a stale bake that names files of another map', () => {
        const stale = async (
            bucket: 'battle-maps' | 'world-maps',
            folder: string,
            createMap: (terrain: object) => Promise<TerrainOwner>
        ) => {
            const [mask, anim, picture, own] = [uuid(), uuid(), uuid(), uuid()];

            const names = { mask, anim, picture, own };

            const urlOf = (name: string) => url(bucket, `${folder}${name}`);

            await createMap({
                scene: { masks: [urlOf(mask)] },
                sceneVersion: 1,
                bakedUrl: urlOf(picture),
                animUrl: urlOf(anim),
            });

            const owner = await createMap({ scene: { masks: [] }, sceneVersion: 2 });

            for (const animUrl of [mask, anim, picture].map(urlOf))
                expect(
                    await bakeTerrain(owner, { ...bake(urlOf(own)), animUrl })
                ).toMatchObject({ stale: true });

            await vi.waitFor(() =>
                expect(removed.has(pathOf(`${folder}${own}`))).toBe(true)
            );

            return Object.entries(names).flatMap(([key, name]) =>
                removed.has(pathOf(`${folder}${name}`)) ? [key] : []
            );
        };

        it('leaves them on a battle map', async () => {
            const deleted = await stale('battle-maps', '', async (data) => ({
                battleMapId: (
                    await raw.battleMap.create({
                        data: {
                            campaignId: marker,
                            name: 'Cave',
                            cols: 2,
                            rows: 2,
                            header: {},
                            terrain: { create: data as never },
                        },
                    })
                ).id,
            }));

            expect(deleted).toEqual(['own']);
        });

        it('leaves them on a world map', async () => {
            await raw.worldMap.deleteMany({ where: { campaignId: marker } });

            // a campaign has one root map, the next one is nested in it
            const parent = async () => {
                const root = await raw.worldMap.findFirst({ where: { campaignId: marker } });

                return (
                    root && {
                        parentMarkerId: (
                            await raw.worldMarker.create({
                                data: { mapId: root.id, kind: 'point', x: 0, y: 0, name: 'Door' },
                            })
                        ).id,
                    }
                );
            };

            const deleted = await stale(
                'world-maps',
                `${TERRAIN_MASK_UPLOAD_PREFIX}/`,
                async (data) => ({
                    worldMapId: (
                        await raw.worldMap.create({
                            data: {
                                campaignId: marker,
                                name: 'World',
                                imageUrl: url('world-maps', uuid()),
                                width: 1,
                                height: 1,
                                ...(await parent()),
                                terrain: { create: data as never },
                            },
                        })
                    ).id,
                })
            );

            expect(deleted).toEqual(['own']);
        });
    });
});
