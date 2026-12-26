import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const files = vi.hoisted(() => ({ remove: vi.fn() }));

vi.mock('next/server', () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock('@/lib/supabase/storage/battle-music-storage', () => ({
    removeTrackFile: files.remove,
    trackPathOwnedBy: (path: string, owner: string) =>
        path.startsWith(`${owner}/`),
    trackObjectPath: (url: string) =>
        url.slice(url.indexOf('/battle-music/') + 14),
}));

import { tracksResource } from '@/lib/server/content/resources/tracks';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const marker = `trkshare-${randomUUID()}`;

const src = `${marker}-src`;

const trackOf = (id: string) => ({
    id: `${marker}-${id}`,
    campaignId: src,
    title: id,
    kind: 'file',
    url: `https://x.test/storage/battle-music/${src}/${randomUUID().replaceAll('-', '')}.mp3`,
});

const inTemplate = trackOf('in-template');

const loose = trackOf('loose');

const remove = async (track: ReturnType<typeof trackOf>) => {
    await tracksResource.remove(
        { campaignId: src } as never,
        track as never
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
};

describe.skipIf(!isLocalDevDatabaseEnv())(
    'a track file shared with a template base (local DB)',
    () => {
        beforeAll(async () => {
            await raw.user.create({
                data: {
                    id: marker,
                    email: `${marker}@example.invalid`,
                    displayName: marker,
                },
            });
            await raw.campaign.create({
                data: {
                    id: src,
                    name: src,
                    dmUserId: marker,
                    inviteCode: randomUUID(),
                },
            });
            await raw.campaignTrack.createMany({ data: [inTemplate, loose] });

            const { campaignId, ...row } = inTemplate;

            await raw.campaignTrackBase.create({
                data: {
                    ...row,
                    id: `${marker}-base`,
                    sourceCampaignId: campaignId,
                    validFrom: 1,
                },
            });
        });

        afterAll(async () => {
            await raw.campaignTrackBase.deleteMany({
                where: { sourceCampaignId: src },
            });
            await raw.campaignTrack.deleteMany({ where: { campaignId: src } });
            await raw.campaign.deleteMany({ where: { id: src } });
            await raw.user.delete({ where: { id: marker } });
            await raw.$disconnect();
        });

        it('keeps a file that only a template base row still names', async () => {
            await remove(inTemplate);

            expect(
                await raw.campaignTrack.count({ where: { id: inTemplate.id } })
            ).toBe(0);
            expect(files.remove).not.toHaveBeenCalled();
        });

        it('removes a file that nobody names', async () => {
            await remove(loose);

            expect(files.remove.mock.calls).toEqual([[loose.url]]);
        });
    }
);
