import { describe, expect, it, vi } from 'vitest';

import { moveCampaignCovers } from '../lib/move-campaign-covers';

const cover = 'data:image/png;base64,AAAA';

const fakeDb = (count = 1) => ({
    campaign: {
        findMany: vi.fn(async () => [{ id: 'c1' }]),
        findUnique: vi.fn(async () => ({ coverImage: cover })),
        updateMany: vi.fn(async () => ({ count })),
    },
});

type Db = Parameters<typeof moveCampaignCovers>[0];

const uploaded = vi.fn(async () => ({
    ok: true as const,
    value: 'https://s/c.png',
}));

describe('moveCampaignCovers', () => {
    it('a dry run uploads and writes nothing', async () => {
        const db = fakeDb();

        const upload = vi.fn(uploaded);

        const moves = await moveCampaignCovers(
            db as unknown as Db,
            upload,
            false
        );

        expect(moves).toEqual([
            { id: 'c1', characters: cover.length, outcome: 'found' },
        ]);
        expect(upload).not.toHaveBeenCalled();
        expect(db.campaign.updateMany).not.toHaveBeenCalled();
    });

    it('apply writes the address only over the cover it uploaded', async () => {
        const db = fakeDb();

        const [move] = await moveCampaignCovers(
            db as unknown as Db,
            uploaded,
            true
        );

        expect(move.outcome).toBe('moved');
        expect(db.campaign.updateMany).toHaveBeenCalledWith({
            where: { id: 'c1', coverImage: cover },
            data: { coverImage: 'https://s/c.png' },
        });
    });

    it('a failed upload leaves the row', async () => {
        const db = fakeDb();

        const [move] = await moveCampaignCovers(
            db as unknown as Db,
            async () => ({ ok: false, message: 'errors.x' }),
            true
        );

        expect(move).toMatchObject({ outcome: 'failed', reason: 'errors.x' });
        expect(db.campaign.updateMany).not.toHaveBeenCalled();
    });
});
