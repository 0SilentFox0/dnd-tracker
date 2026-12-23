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

/** Answers like Prisma: only the selected columns. */
const pick = (row: object, { select }: { select: object }) =>
    Object.fromEntries(Object.entries(row).filter(([key]) => key in select));

beforeEach(() => vi.clearAllMocks());

describe('campaigns sent to members', () => {
    it('the list has no rules, and the invite code only for the DM', async () => {
        db.campaign.findMany.mockImplementation(async (args) =>
            [campaign('mine', 'dm'), campaign('joined', 'player')].map((row) =>
                pick(row, args)
            )
        );

        const [mine, joined] = await listUserCampaigns('u1');

        expect(mine).not.toHaveProperty('rules');
        expect(joined).not.toHaveProperty('rules');
        expect(mine.inviteCode).toBe('code-mine');
        expect(joined).not.toHaveProperty('inviteCode');
    });

    it('one campaign follows the same rule', async () => {
        db.campaign.findUnique.mockImplementation(async (args) =>
            pick(campaign('c', 'player'), args)
        );

        const own = await readCampaign('c', true);

        expect(own).not.toHaveProperty('rules');
        expect(own?.inviteCode).toBe('code-c');

        const seen = await readCampaign('c', false);

        expect(seen).toMatchObject({ id: 'c' });
        expect(seen).not.toHaveProperty('rules');
        expect(seen).not.toHaveProperty('inviteCode');
    });

    it('members carry the public profile only', async () => {
        db.campaign.findMany.mockResolvedValue([]);

        await listUserCampaigns('u1');

        expect(
            db.campaign.findMany.mock.lastCall?.[0].select.members.select.user
        ).toEqual({ select: { id: true, displayName: true, avatar: true } });
    });

    it('a missing campaign stays null', async () => {
        db.campaign.findUnique.mockResolvedValue(null);

        expect(await readCampaign('c', false)).toBeNull();
    });
});

describe('a whole campaign row for a member', () => {
    it('hides the hidden rule sections and the invite code from players only', () => {
        const row = campaign('c', 'player');

        expect(campaignForViewer(row, true)).toEqual(row);

        const seen = campaignForViewer(row, false);

        expect(seen.rules).toEqual(playerRules);
        expect(seen).not.toHaveProperty('inviteCode');
    });

    it.each([null, 'broken', []])('unreadable rules %j pass through', (raw) => {
        expect(
            campaignForViewer({ inviteCode: 'x', rules: raw }, false).rules
        ).toEqual(raw);
    });
});
