import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const h = {
    character: { findUnique: vi.fn(), findMany: vi.fn(async () => []) },
};

fakeModule('@/lib/db', () => ({ prisma: h }));

import { getOperation } from '../get';

import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';

const row = (controlledBy: string) => ({
    id: 'ch1',
    campaignId: 'camp',
    controlledBy,
    knownSpells: [],
    campaign: {
        id: 'camp',
        name: 'Camp',
        inviteCode: 'SECRET',
        rules: { system: { key: 'wfrp' }, tables: { critHead: [] } },
    },
});

const read = (isDM: boolean) =>
    getOperation.run(
        {
            access: {
                userId: 'u',
                isDM,
                campaign: { rules: { scales: { list: [] } } },
            } as unknown as CampaignAccessResult,
            campaignId: 'camp',
            characterId: 'ch1',
        },
        { characterId: 'ch1' }
    ) as Promise<{ campaign: Record<string, unknown> }>;

beforeEach(() => vi.clearAllMocks());

describe('get character: campaign fields', () => {
    it('shows the invite code and hidden rules to the DM', async () => {
        h.character.findUnique.mockResolvedValue(row('other'));

        const { campaign } = await read(true);

        expect(campaign.inviteCode).toBe('SECRET');
        expect(campaign.rules).toHaveProperty('tables');
    });

    it('hides the invite code and hidden rules from the owning player', async () => {
        h.character.findUnique.mockResolvedValue(row('u'));

        const { campaign } = await read(false);

        expect(campaign).not.toHaveProperty('inviteCode');
        expect(campaign.name).toBe('Camp');
        expect(campaign.rules).toEqual({ system: { key: 'wfrp' } });
    });
});
