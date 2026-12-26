import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({
    unstable_cache: (fn: unknown) => fn,
    revalidateTag: vi.fn(),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ isDM: true, userId: 'dm' })),
    requireCampaignAccess: vi.fn(async () => ({ isDM: true, userId: 'dm' })),
}));
vi.mock('@/lib/supabase/storage/world-map-storage', async (orig) => ({
    ...(await orig<
        typeof import('@/lib/supabase/storage/world-map-storage')
    >()),
    ownedUnitProfilePath: () => false,
}));

import { copyContent } from '@/lib/server/content/copy/service';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';
import { putUnitProfileHandler } from '@/lib/server/units/profile-handlers';
import { sessionDmActor } from '@/lib/utils/api/access/actor';
import { initialRules } from '@/lib/utils/rules/initial-rules';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `copyprof-${randomUUID()}`;

const src = `${marker}-src`;

const tgt = `${marker}-tgt`;

const unitId = `c${randomUUID().replaceAll('-', '').slice(0, 24)}`;

const url = (n: number) => `https://example.invalid/units/${src}/${n}.png`;

const doc = (t: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }],
});

const put = (id: string, body: unknown) =>
    putUnitProfileHandler(
        new Request('http://x', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        }),
        tgt,
        id
    );

describe.skipIf(!isLocalDevDatabaseEnv())(
    'content copy of a unit with a profile (local DB)',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });

            for (const cid of [src, tgt]) {
                await raw.campaign.create({
                    data: {
                        id: cid,
                        name: cid,
                        kind: 'campaign',
                        dmUserId: marker,
                        inviteCode: randomUUID(),
                        rules: initialRules({ key: 'dnd5e' }),
                    } as never,
                });
                await raw.campaignMember.create({
                    data: {
                        campaignId: cid,
                        userId: marker,
                        role: 'dm',
                    } as never,
                });
            }

            await raw.unit.create({
                data: {
                    id: unitId,
                    campaignId: src,
                    name: 'Archer',
                    level: 1,
                    maxHp: 5,
                    armorClass: 10,
                } as never,
            });
            await raw.unitProfile.create({
                data: {
                    campaignId: src,
                    unitId,
                    lore: doc('lore'),
                    gallery: [url(1), url(2)],
                },
            });
        });

        afterAll(async () => {
            const where = { campaignId: { in: [src, tgt] } };

            await raw.unitProfile.deleteMany({ where });
            await raw.unit.deleteMany({ where });
            await raw.campaignMember.deleteMany({ where: { userId: marker } });
            await raw.campaign.deleteMany({
                where: { id: { in: [src, tgt] } },
            });
            await raw.user.delete({ where: { id: marker } });
            await raw.$disconnect();
        });

        it('creates the profile under the new unit id and keeps the source gallery URLs', async () => {
            const { targets } = await copyContent({
                actor: sessionDmActor(src, marker),
                items: [{ kind: 'units', ids: [unitId] }],
                targets: { campaignIds: [tgt] },
            });

            expect(targets[0].status).toBe('ok');

            const unit = await raw.unit.findFirstOrThrow({
                where: { campaignId: tgt, name: 'Archer' },
            });

            expect(unit.id).not.toBe(unitId);

            const profile = await raw.unitProfile.findUniqueOrThrow({
                where: {
                    campaignId_unitId: { campaignId: tgt, unitId: unit.id },
                },
            });

            expect(profile).toMatchObject({
                lore: doc('lore'),
                gallery: [url(1), url(2)],
                version: 1,
            });
            expect(
                await raw.unitProfile.count({
                    where: { campaignId: tgt, unitId },
                })
            ).toBe(0);
            expect(
                await raw.unitProfile.count({ where: { campaignId: src } })
            ).toBe(1);
        });

        it('a next save may resubmit the copied (foreign) gallery URLs but not new foreign ones', async () => {
            const unit = await raw.unit.findFirstOrThrow({
                where: { campaignId: tgt, name: 'Archer' },
            });

            const ok = await put(unit.id, {
                expectedVersion: 1,
                gallery: [url(2), url(1)],
            });

            expect(ok.status).toBe(200);
            expect((await ok.json()).profile).toMatchObject({
                gallery: [url(2), url(1)],
                version: 2,
            });

            const foreign = await put(unit.id, {
                expectedVersion: 2,
                gallery: [url(2), url(99)],
            });

            expect(foreign.status).toBe(400);
        });
    }
);
