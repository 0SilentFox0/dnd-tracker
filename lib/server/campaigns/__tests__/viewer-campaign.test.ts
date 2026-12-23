import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const db = { campaign: { findMany: vi.fn(), findUnique: vi.fn() } };

fakeModule('@/lib/db', () => ({ prisma: db }));

import { listUserCampaigns, readCampaign } from '../read-campaign';
import { campaignForViewer } from '../viewer-campaign';

const rules = {
    system: { key: 'wfrp' },
    edition: { preset: 'canon5e' },
    tables: { critHead: [{ max: 100, text: 'secret', effects: [] }] },
};

const campaign = (id: string, role: 'dm' | 'player') => ({
    id,
    inviteCode: `code-${id}`,
    rules,
    members: [{ userId: 'u1', role }],
});

const { tables: _tables, ...playerRules } = rules;

beforeEach(() => vi.clearAllMocks());

describe('campaign rows sent to members', () => {
    it('the list hides the hidden rule sections of joined campaigns only', async () => {
        db.campaign.findMany.mockResolvedValue([
            campaign('mine', 'dm'),
            campaign('joined', 'player'),
        ]);

        const [mine, joined] = await listUserCampaigns('u1');

        expect(mine.rules).toEqual(rules);
        expect(joined.rules).toEqual(playerRules);
        expect(joined).not.toHaveProperty('inviteCode');
    });

    it('one campaign follows the same rule', async () => {
        db.campaign.findUnique.mockResolvedValue(campaign('c', 'player'));

        expect((await readCampaign('c', true))?.rules).toEqual(rules);

        const seen = await readCampaign('c', false);

        expect(seen?.rules).toEqual(playerRules);
        expect(seen).not.toHaveProperty('inviteCode');
    });

    it('a missing campaign stays null', async () => {
        db.campaign.findUnique.mockResolvedValue(null);

        expect(await readCampaign('c', false)).toBeNull();
    });

    it.each([null, 'broken', []])('unreadable rules %j pass through', (raw) => {
        expect(
            campaignForViewer({ inviteCode: 'x', rules: raw }, false).rules
        ).toEqual(raw);
    });
});
