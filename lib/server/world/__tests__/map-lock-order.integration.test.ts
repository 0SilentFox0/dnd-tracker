import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/db';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { assertWorldMapRoom } from '@/lib/server/world/map/room';

const run = isLocalDevDatabaseEnv() ? describe : describe.skip;

const userId = randomUUID();

const mapData = (campaignId: string, name: string) => ({
    campaignId,
    name,
    imageUrl: `https://example.test/${name}.webp`,
    width: 10,
    height: 10,
});

run('the lock order of a new world map', () => {
    let campaignId: string;

    let parentIds: string[] = [];

    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: userId,
                email: `${userId}@example.test`,
                displayName: 'lock order',
            },
        });
        campaignId = (
            await prisma.campaign.create({
                data: {
                    name: 'lock order',
                    dmUserId: userId,
                    inviteCode: userId.slice(0, 12),
                },
            })
        ).id;

        const root = await prisma.worldMap.create({
            data: mapData(campaignId, 'root'),
        });

        parentIds = [];

        for (const i of [1, 2])
            parentIds.push(
                (
                    await prisma.worldMarker.create({
                        data: {
                            mapId: root.id,
                            kind: 'point',
                            x: 0.1 * i,
                            y: 0.1,
                            name: `m${i}`,
                        },
                    })
                ).id
            );
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { dmUserId: userId } });
        await prisma.user.deleteMany({ where: { id: userId } });
    });

    const create = (name: string, parentMarkerId: string) =>
        prisma.$transaction(async (tx) => {
            await assertWorldMapRoom(tx, campaignId);
            await sleep(600);
            await tx.worldMap.create({
                data: { ...mapData(campaignId, name), parentMarkerId },
            });
        });

    it('does not deadlock a creation that already holds the campaign row', async () => {
        const assistant = withCampaignRuntimeWrite(campaignId, async () => {
            await sleep(300);
            await create('by-assistant', parentIds[0]);
        });

        await sleep(50);

        const results = await Promise.allSettled([
            assistant,
            create('by-dm', parentIds[1]),
        ]);

        expect(results.map((r) => r.status)).toEqual([
            'fulfilled',
            'fulfilled',
        ]);
    });
});
