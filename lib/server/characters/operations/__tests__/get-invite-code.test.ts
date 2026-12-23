import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const h = {
    character: { findUnique: vi.fn() },
};

fakeModule('@/lib/db', () => ({ prisma: h }));
fakeModule('@/lib/utils/api/api-auth', () => ({ requireAuth: vi.fn() }));

import { getOperation } from '../get';

const row = (role: 'dm' | 'player') => ({
    id: 'ch1',
    campaignId: 'camp',
    controlledBy: 'p1',
    notes: 'private',
    knownSpells: [],
    campaign: {
        id: 'camp',
        name: 'Camp',
        inviteCode: 'SECRET',
        rules: { system: { key: 'wfrp' }, tables: { critHead: [] } },
        members: [{ userId: 'u', role }],
    },
});

const read = () =>
    getOperation.run(
        { userId: 'u', campaignId: 'camp' },
        { characterId: 'ch1' }
    ) as Promise<{ campaign: Record<string, unknown> }>;

beforeEach(() => vi.clearAllMocks());

describe('get character: campaign fields', () => {
    it('shows the invite code and hidden rules to the DM', async () => {
        h.character.findUnique.mockResolvedValue({
            ...row('dm'),
            controlledBy: 'other',
        });

        const { campaign } = await read();

        expect(campaign.inviteCode).toBe('SECRET');
        expect(campaign.rules).toHaveProperty('tables');
    });

    it('hides the invite code and hidden rules from the owning player', async () => {
        h.character.findUnique.mockResolvedValue({
            ...row('player'),
            controlledBy: 'u',
        });

        const { campaign } = await read();

        expect(campaign).not.toHaveProperty('inviteCode');
        expect(campaign.name).toBe('Camp');
        expect(campaign.rules).toEqual({ system: { key: 'wfrp' } });
    });
});
