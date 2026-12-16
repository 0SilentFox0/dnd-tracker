import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    update: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { campaignTrack: { update: mocks.update } },
}));
vi.mock('@/lib/supabase/battle-music-storage', () => ({}));
vi.mock('@/lib/server/billing/entitlements', () => ({}));
import { toCampaignTrack } from '@/lib/server/audio/track-store';
import { tracksResource } from '@/lib/server/content/resources/tracks';

const actor = { campaignId: 'c1' } as never;

const existing = { id: 't1', kind: 'youtube' } as never;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.update.mockResolvedValue({});
});

describe('tracks resource', () => {
    it('writes category (blank becomes null) and isFavorite on update', async () => {
        await tracksResource.update(actor, existing, {
            category: '',
            isFavorite: true,
        });

        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 't1' },
            data: expect.objectContaining({ category: null, isFavorite: true }),
        });

        await tracksResource.update(actor, existing, { category: 'Mood' });

        expect(mocks.update.mock.calls[1][0].data).toMatchObject({
            category: 'Mood',
            isFavorite: undefined,
        });
    });

    it('exposes category and isFavorite in list items and the mapper', () => {
        expect(tracksResource.listFields).toEqual(
            expect.arrayContaining(['category', 'isFavorite'])
        );
        expect(
            toCampaignTrack({
                id: 't1',
                title: 'A',
                kind: 'youtube',
                url: null,
                youtubeId: 'x',
                durationSec: null,
                sortOrder: 0,
                createdAt: new Date(0),
                category: 'Mood',
                isFavorite: true,
            } as never)
        ).toMatchObject({ category: 'Mood', isFavorite: true });
    });
});
