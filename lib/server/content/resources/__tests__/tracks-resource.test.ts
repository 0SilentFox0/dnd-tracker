import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    update: vi.fn(),
    deleteMany: vi.fn(),
    itemDeleteMany: vi.fn(),
    findFirst: vi.fn(),
    namesIn: vi.fn(),
    queueRemoval: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaignTrack: {
            update: mocks.update,
            deleteMany: mocks.deleteMany,
            findFirst: mocks.findFirst,
        },
        campaignTrackPlaylistItem: { deleteMany: mocks.itemDeleteMany },
    },
}));
vi.mock('@/lib/server/uploads/object-references', () => ({
    objectNamesIn: mocks.namesIn,
}));
vi.mock('@/lib/supabase/storage/battle-music-storage', () => ({
    trackObjectPath: () => 'c1/file.mp3',
    trackPathOwnedBy: () => true,
}));
vi.mock('@/lib/server/content/write-context', () => ({
    currentContentWrite: () => ({ onTrackFileRemoved: mocks.queueRemoval }),
}));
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
    const fileTrack = {
        id: 't1',
        kind: 'file',
        url: 'https://s/c1/file.mp3',
    } as never;

    it('keeps the file while a clone or a template still plays it', async () => {
        mocks.namesIn.mockResolvedValue(new Set(['file.mp3']));

        await tracksResource.remove(actor, fileTrack);

        expect(mocks.queueRemoval).not.toHaveBeenCalled();
        // the rows of a template base are a table of their own
        expect(mocks.namesIn).toHaveBeenCalledWith(
            expect.anything(),
            ['campaign_tracks', 'campaign_tracks_base'],
            ['file.mp3']
        );
    });

    it('removes the file of the last row that points at it', async () => {
        mocks.namesIn.mockResolvedValue(new Set());

        await tracksResource.remove(actor, fileTrack);

        expect(mocks.queueRemoval).toHaveBeenCalledWith(
            'https://s/c1/file.mp3'
        );
    });

    it('removing a track drops its playlist items of this campaign only', async () => {
        await tracksResource.remove(actor, { id: 'base1', kind: 'youtube' } as never);

        expect(mocks.itemDeleteMany).toHaveBeenCalledWith({
            where: { trackId: 'base1', playlist: { campaignId: 'c1' } },
        });
    });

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

    it('a new video drops the duration of the old one', async () => {
        const video = {
            id: 't1',
            kind: 'youtube',
            youtubeId: 'aaaaaaaaaaa',
            durationSec: 200,
        } as never;

        await tracksResource.update(actor, video, {
            url: 'https://youtu.be/bbbbbbbbbbb',
        });

        expect(mocks.update.mock.calls[0][0].data.durationSec).toBeNull();
    });
});
