import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
}));

vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    listUnitProfileFiles: s.list,
    removeUnitProfileObjects: s.remove,
}));

import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/campaign/world';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';
import { sweepOrphanUnitProfileFiles } from '@/lib/server/units/profile-file-sweep';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `sweep-${randomUUID()}`;

const ids = {
    user: marker,
    owner: `${marker}-owner`,
    other: `${marker}-other`,
    tpl: `${marker}-tpl`,
    unitA: `${marker}-ua`,
    unitB: `${marker}-ub`,
};

const hex = () => randomUUID().replaceAll('-', '');

const old = Date.now() - 2 * LOCATION_ORPHAN_MIN_AGE_MS;

const files = {
    inOtherCampaign: `${hex()}.png`,
    inBase: `${hex()}.png`,
    inLore: `${hex()}.png`,
    orphanOld: `${hex()}.png`,
    orphanYoung: `${hex()}.png`,
};

const url = (name: string) =>
    `https://example.invalid/units/${ids.owner}/${name}`;

const doc = (text: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const facts = { tags: [], fields: [], text: doc('') };

describe.skipIf(!isLocalDevDatabaseEnv())(
    'sweepOrphanUnitProfileFiles (local DB, storage faked)',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: ids.user,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });
            await raw.campaign.createMany({
                data: [ids.owner, ids.other, ids.tpl].map((id) => ({
                    id,
                    name: id,
                    dmUserId: ids.user,
                    inviteCode: randomUUID(),
                    kind: id === ids.tpl ? 'template' : 'campaign',
                })),
            });
            await raw.unit.createMany({
                data: [
                    { id: ids.unitA, campaignId: ids.other, name: 'a' },
                    { id: ids.unitB, campaignId: ids.owner, name: 'b' },
                ],
            });
            await raw.unitProfile.createMany({
                data: [
                    {
                        campaignId: ids.other,
                        unitId: ids.unitA,
                        gallery: [url(files.inOtherCampaign)],
                        facts,
                    },
                    {
                        campaignId: ids.owner,
                        unitId: ids.unitB,
                        lore: doc(url(files.inLore)),
                        facts,
                    },
                ],
            });
            await raw.unitProfileRelease.create({
                data: {
                    sourceCampaignId: ids.tpl,
                    unitId: ids.unitA,
                    lore: doc(''),
                    facts,
                    gallery: [url(files.inBase)],
                    validFrom: 1,
                },
            });
        });

        afterAll(async () => {
            await raw.unitProfileRelease.deleteMany({
                where: { sourceCampaignId: ids.tpl },
            });
            await raw.unitProfile.deleteMany({
                where: { campaignId: { in: [ids.owner, ids.other] } },
            });
            await raw.unit.deleteMany({
                where: { campaignId: { in: [ids.owner, ids.other] } },
            });
            await raw.campaign.deleteMany({
                where: { id: { in: [ids.owner, ids.other, ids.tpl] } },
            });
            await raw.user.delete({ where: { id: ids.user } });
            await raw.$disconnect();
        });

        it('keeps referenced and young files, deletes only the old unreferenced one', async () => {
            s.list.mockResolvedValue([
                { name: files.inOtherCampaign, createdAt: old },
                { name: files.inBase, createdAt: old },
                { name: files.inLore, createdAt: old },
                { name: files.orphanOld, createdAt: old },
                { name: files.orphanYoung, createdAt: Date.now() },
            ]);
            s.remove.mockResolvedValue(undefined);

            expect(await sweepOrphanUnitProfileFiles(ids.owner)).toEqual({
                deleted: 1,
            });
            expect(s.remove).toHaveBeenCalledWith(ids.owner, [files.orphanOld]);
        });
    }
);
