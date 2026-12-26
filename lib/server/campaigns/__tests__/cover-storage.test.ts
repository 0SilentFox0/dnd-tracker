import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    update: vi.fn(async () => ({ members: [] })),
    resolve: vi.fn(),
    locked: { now: false },
}));

vi.mock('@/lib/db', () => ({
    prisma: { campaign: { update: mocks.update } },
}));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: async (_id: string, run: () => unknown) => {
        mocks.locked.now = true;

        try {
            return await run();
        } finally {
            mocks.locked.now = false;
        }
    },
    withCampaignRuntimeWrite: (_id: string, run: () => unknown) => run(),
}));
vi.mock('@/lib/server/content/write-context', () => ({
    afterContentCommit: vi.fn(),
}));
vi.mock('@/lib/supabase/storage/image-storage', () => ({
    resolveImageForPersistence: mocks.resolve,
    YEAR_CACHE_SECONDS: '31536000',
}));

import { updateCampaignSettings } from '@/lib/server/campaigns/action-service/settings';
import type { Actor } from '@/lib/utils/api/access/actor';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'dm',
    isDM: true,
    via: 'session',
    scopes: null,
};

const dataUrl = 'data:image/webp;base64,AAAA';

const stored = () =>
    (
        mocks.update.mock.calls[0] as unknown as [
            { data: { coverImage?: string | null } },
        ]
    )[0].data.coverImage;

describe('the cover of a campaign', () => {
    beforeEach(() => {
        mocks.update.mockClear();
        mocks.resolve.mockReset();
    });

    it('a new picture goes to storage, the row keeps its address', async () => {
        mocks.resolve.mockResolvedValue({
            ok: true,
            value: 'https://s/c.webp',
        });

        await updateCampaignSettings(actor, { coverImage: dataUrl });

        expect(mocks.resolve).toHaveBeenCalledWith(
            dataUrl,
            expect.objectContaining({
                campaignId: 'c1',
                bucket: 'campaign-covers',
            })
        );
        expect(stored()).toBe('https://s/c.webp');
    });

    it('a failed upload is a 400 and nothing is written', async () => {
        mocks.resolve.mockResolvedValue({ ok: false, message: 'errors.x' });

        await expect(
            updateCampaignSettings(actor, { coverImage: dataUrl })
        ).rejects.toMatchObject({ status: 400 });
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('a change without the cover does not touch storage', async () => {
        await updateCampaignSettings(actor, { name: 'New' });

        expect(mocks.resolve).not.toHaveBeenCalled();
        expect(stored()).toBeUndefined();
    });

    it('the picture is stored before the campaign row is locked', async () => {
        let held: boolean | undefined;

        mocks.resolve.mockImplementation(async () => {
            held = mocks.locked.now;

            return { ok: true, value: 'https://s/c.webp' };
        });

        await updateCampaignSettings(actor, { coverImage: dataUrl });

        expect(held).toBe(false);
    });
});
