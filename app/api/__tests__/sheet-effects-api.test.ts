import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as mod from '@/app/api/campaigns/[id]/characters/[characterId]/sheet-effects/[entryId]/route';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));

const tx = {
    $queryRaw: vi.fn(),
    campaign: { findUniqueOrThrow: vi.fn() },
    character: { update: vi.fn() },
};

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findUnique: vi.fn() },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));

const access = (userId: string, role: 'dm' | 'player') =>
    ({
        userId,
        isDM: role === 'dm',
        campaign: { id: 'camp', members: [{ userId, role }] },
    }) as never;

const entry = (id: string) => ({
    id,
    spellId: 'sp',
    name: 'Water Breathing',
    casterId: 'ch',
    casterName: 'Hero',
    expiresAt: 500,
});

const del = (entryId: string) =>
    mod.DELETE(new Request('http://x', { method: 'DELETE' }), {
        params: Promise.resolve({ id: 'camp', characterId: 'ch', entryId }),
    });

describe('DELETE sheet effect', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            id: 'ch',
            campaignId: 'camp',
            controlledBy: 'owner',
        } as never);
        tx.campaign.findUniqueOrThrow.mockResolvedValue({ gameMinutes: 100 });
        tx.$queryRaw.mockResolvedValue([
            {
                id: 'ch',
                resources: {},
                experience: 0,
                characteristics: null,
                sheetEffects: [entry('a'), entry('b')],
            },
        ]);
    });

    it('another player gets 403', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('other', 'player')
        );

        expect((await del('a')).status).toBe(403);
        expect(tx.character.update).not.toHaveBeenCalled();
    });

    it('an unknown entry is 404', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('owner', 'player')
        );

        expect((await del('zzz')).status).toBe(404);
        expect(tx.character.update).not.toHaveBeenCalled();
    });

    it('the owner removes the entry', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('owner', 'player')
        );

        expect((await del('a')).status).toBe(200);
        expect(tx.character.update.mock.calls[0][0].data.sheetEffects).toEqual([
            entry('b'),
        ]);
    });

    it('the DM may remove it too', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm', 'dm')
        );

        expect((await del('b')).status).toBe(200);
    });
});
