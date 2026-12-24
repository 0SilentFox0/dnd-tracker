import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { contentLayer, invalidateCampaignLayer } from '@/lib/db/content-layer';
import { createScopedDatabase } from '@/lib/server/content/write-context';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const scoped = createScopedDatabase(raw.$extends(contentLayer()));

vi.mock('@/lib/db', () => ({
    get prisma() {
        return scoped;
    },
}));

import { buildSourceIdToNew } from '../copy-test-heroes';

const marker = `copy-${randomUUID()}`;

const template = `${marker}-tpl`;

const layered = `${marker}-layered`;

const plain = `${marker}-plain`;

const kept = `${marker}-kept`;

const changed = `${marker}-changed`;

const campaign = (id: string, extra: object = {}) =>
    raw.campaign.create({
        data: {
            id,
            name: id,
            dmUserId: marker,
            inviteCode: randomUUID(),
            ...extra,
        },
    });

describe.skipIf(!isLocalDevDatabaseEnv())(
    'content ids of the target campaign',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });
            await campaign(template);
            await campaign(plain);
            await campaign(layered, { baseSourceId: template, baseVersion: 1 });
            await raw.featBase.createMany({
                data: [kept, changed].map((id) => ({
                    id,
                    name: id,
                    updatedAt: new Date(),
                    sourceCampaignId: template,
                    validFrom: 1,
                })),
            });
            await raw.feat.createMany({
                data: [
                    { campaignId: layered, sourceId: changed, name: 'Changed' },
                    { campaignId: layered, name: 'Own' },
                    {
                        id: `${marker}-copy`,
                        campaignId: plain,
                        sourceId: kept,
                        name: 'Copy',
                    },
                    { campaignId: plain, name: 'Own' },
                ],
            });
            invalidateCampaignLayer();
        });

        afterAll(async () => {
            const campaignId = { startsWith: marker };

            await raw.feat.deleteMany({ where: { campaignId } });
            await raw.featBase.deleteMany({
                where: { sourceCampaignId: template },
            });
            await raw.campaign.deleteMany({ where: { id: campaignId } });
            await raw.user.deleteMany({ where: { id: marker } });
            await raw.$disconnect();
        });

        it('are the template ids on a template base, the copied ids otherwise', async () => {
            expect(await buildSourceIdToNew(layered)).toEqual(
                new Map([
                    [kept, kept],
                    [changed, changed],
                ])
            );
            expect(await buildSourceIdToNew(plain)).toEqual(
                new Map([[kept, `${marker}-copy`]])
            );
        });
    }
);
