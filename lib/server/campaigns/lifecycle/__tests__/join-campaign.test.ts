import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const db = vi.hoisted(() => ({
    campaign: { findUnique: vi.fn() },
    campaignMember: { create: vi.fn(), count: vi.fn() },
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
    $transaction: vi.fn(),
}));

const plan = vi.hoisted(() => ({ getUserPlan: vi.fn() }));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/billing/entitlements', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('@/lib/server/billing/entitlements')
    >()),
    getUserPlan: plan.getUserPlan,
}));
vi.mock('@/lib/cache/campaign-list', () => ({
    invalidateCampaignLists: vi.fn(),
}));
vi.mock('@/lib/server/users/db-user', () => ({
    ensureDbUser: vi.fn(),
    PUBLIC_USER_SELECT: {},
}));

import { getJoinPreview, joinCampaignByCode } from '../join-campaign';

const campaign = (over: Record<string, unknown> = {}) => ({
    id: 'c1',
    name: 'Zorya',
    kind: 'campaign',
    status: 'active',
    dmUserId: 'dm',
    inviteCode: 'X',
    members: [{ userId: 'dm', role: 'dm', user: { displayName: 'Master' } }],
    ...over,
});

beforeEach(() => {
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (cb: (tx: typeof db) => unknown) =>
        cb(db)
    );
    db.$queryRaw.mockResolvedValue([{ id: 'c1' }]);
    db.campaignMember.count.mockResolvedValue(0);
    plan.getUserPlan.mockResolvedValue('free');
});

describe('joinCampaignByCode', () => {
    it('looks the code up uppercase with an exact match', async () => {
        db.campaign.findUnique.mockResolvedValue(
            campaign({ inviteCode: 'AB3K9Z' })
        );
        db.campaignMember.create.mockResolvedValue({ id: 'm1' });

        const result = await joinCampaignByCode('u1', {} as never, 'ab3k9z');

        expect(result.ok).toBe(true);
        expect(db.campaign.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({ where: { inviteCode: 'AB3K9Z' } })
        );
    });

    it('still finds legacy codes with 0 and O', async () => {
        db.campaign.findUnique.mockResolvedValue(
            campaign({ inviteCode: 'O0O0O0' })
        );
        db.campaignMember.create.mockResolvedValue({ id: 'm1' });

        await joinCampaignByCode('u1', {} as never, 'o0o0o0');

        expect(db.campaign.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({ where: { inviteCode: 'O0O0O0' } })
        );
    });
});

describe('joinCampaignByCode rotated code', () => {
    it('answers 404 when the code changed before the transaction', async () => {
        db.campaign.findUnique
            .mockResolvedValueOnce(campaign())
            .mockResolvedValueOnce(campaign({ inviteCode: 'NEW234' }));

        await expect(
            joinCampaignByCode('u1', {} as never, 'X')
        ).rejects.toMatchObject({
            status: 404,
            message: API_ERRORS.CAMPAIGN_NOT_FOUND,
        });
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });

    it('answers 404 when the campaign is gone', async () => {
        db.campaign.findUnique.mockResolvedValueOnce(campaign());
        db.$queryRaw.mockResolvedValue([]);

        await expect(
            joinCampaignByCode('u1', {} as never, 'X')
        ).rejects.toMatchObject({ status: 404 });
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });
});

it('the losing join of a double click answers "already a member"', async () => {
    db.campaign.findUnique.mockResolvedValue(campaign({ inviteCode: 'X' }));
    db.campaignMember.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'x',
        })
    );

    expect(await joinCampaignByCode('u1', {} as never, 'X')).toMatchObject({
        ok: false,
        status: 400,
        error: API_ERRORS.ALREADY_MEMBER,
    });
});

describe('joinCampaignByCode player limit', () => {
    const withPlayers = (n: number) =>
        campaign({
            members: [
                { userId: 'dm', role: 'dm' },
                ...Array.from({ length: n }, (_, i) => ({
                    userId: `p${i}`,
                    role: 'player',
                })),
            ],
        });

    it('blocks the join over the DM plan limit', async () => {
        db.campaign.findUnique.mockResolvedValue(withPlayers(7));
        db.campaignMember.count.mockResolvedValue(7);

        await expect(
            joinCampaignByCode('u1', {} as never, 'X')
        ).rejects.toMatchObject({ status: 403, params: { limit: 7 } });
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });

    it('uses the DM plan, not the joining user plan', async () => {
        plan.getUserPlan.mockResolvedValue('hero');
        db.campaign.findUnique.mockResolvedValue(withPlayers(7));
        db.campaignMember.count.mockResolvedValue(7);
        db.campaignMember.create.mockResolvedValue({ id: 'm1' });

        expect((await joinCampaignByCode('u1', {} as never, 'X')).ok).toBe(
            true
        );
        expect(plan.getUserPlan).toHaveBeenCalledWith('dm');
    });

    it('locks the campaign row, then the join lock, then checks the code and counts players', async () => {
        const order: string[] = [];

        db.$queryRaw.mockImplementation(async (sql: TemplateStringsArray) => {
            order.push(
                sql.join('?').includes('FOR NO KEY UPDATE') ? 'row' : 'other'
            );

            return [{ id: 'c1' }];
        });
        db.campaign.findUnique.mockImplementation(async () => {
            order.push('code');

            return campaign();
        });
        db.$executeRaw.mockImplementation(async () => order.push('lock'));
        db.campaignMember.count.mockImplementation(async () => {
            order.push('count');

            return 0;
        });
        db.campaignMember.create.mockImplementation(async () => {
            order.push('create');

            return { id: 'm1' };
        });

        await joinCampaignByCode('u1', {} as never, 'X');

        expect(order).toEqual([
            'code',
            'row',
            'lock',
            'code',
            'count',
            'create',
        ]);
    });
});

describe('getJoinPreview', () => {
    it('returns member for a member and for the DM', async () => {
        db.campaign.findUnique.mockResolvedValue(campaign());

        expect(await getJoinPreview('dm', 'X')).toEqual({
            kind: 'member',
            campaignId: 'c1',
        });
    });

    it('returns the campaign card for a new user', async () => {
        db.campaign.findUnique.mockResolvedValue(campaign());

        expect(await getJoinPreview('u1', 'x')).toEqual({
            kind: 'joinable',
            campaign: { id: 'c1', name: 'Zorya', dmName: 'Master' },
        });
    });

    it.each([
        [null, API_ERRORS.CAMPAIGN_NOT_FOUND],
        [campaign({ kind: 'template' }), API_ERRORS.TEMPLATE_NOT_JOINABLE],
        [campaign({ demoOwnerId: 'owner' }), API_ERRORS.DEMO_NOT_JOINABLE],
        [campaign({ status: 'archived' }), API_ERRORS.CAMPAIGN_NOT_ACTIVE],
    ])('rejects %#', async (found, error) => {
        db.campaign.findUnique.mockResolvedValue(found);

        expect(await getJoinPreview('u1', 'X')).toMatchObject({
            ok: false,
            error,
        });
    });
});

describe('joinCampaignByCode demo copy', () => {
    it('refuses a demo copy and creates no membership', async () => {
        db.campaign.findUnique.mockResolvedValue(
            campaign({ demoOwnerId: 'owner' })
        );

        expect(await joinCampaignByCode('u1', {} as never, 'X')).toMatchObject({
            ok: false,
            error: API_ERRORS.DEMO_NOT_JOINABLE,
            status: 403,
        });
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });
});
