import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CampaignKind, CampaignRole } from '@/lib/constants/campaign/campaigns';
import { INVITE_CODE_ATTEMPTS } from '@/lib/utils/campaigns/invite-code';

const OLD_CODE = 'OLD234';

type Member = { id: string; userId: string; role: string };

const h = vi.hoisted(() => ({
    campaign: {} as Record<string, unknown> & {
        inviteCode: string;
        members: Member[];
    },
    transaction: vi.fn(),
    updateCampaign: vi.fn(),
    kvDel: vi.fn(),
    requireDM: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/cache/kv', () => ({ kvDel: h.kvDel }));
vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: vi.fn(),
}));
vi.mock('@/lib/server/call/livekit', () => ({ removeParticipant: vi.fn() }));
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<object>()),
    checkRateLimit: async () => ({ allowed: true }),
}));
vi.mock('@/lib/utils/api/api-auth', async (orig) => ({
    ...(await orig<object>()),
    requireAuthUser: async () => ({
        userId: 'p1',
        authUser: { id: 'p1', email: 'p1@x.y' },
    }),
    requireDM: h.requireDM,
}));
vi.mock('@/lib/db', () => {
    const db = {
        $queryRaw: async () => [{ id: 'c1' }],
        $executeRaw: async () => 0,
        campaign: {
            findUnique: async ({
                where,
            }: {
                where: { id?: string; inviteCode?: string };
            }) =>
                where.id === 'c1' || where.inviteCode === h.campaign.inviteCode
                    ? { ...h.campaign }
                    : null,
            update: h.updateCampaign,
        },
        campaignMember: {
            findUnique: async ({ where }: { where: { id: string } }) => {
                const found = h.campaign.members.find((m) => m.id === where.id);

                return found ? { ...found, campaignId: 'c1' } : null;
            },
            findMany: async () => h.campaign.members,
            deleteMany: async ({ where }: { where: { id: string } }) => {
                h.campaign.members = h.campaign.members.filter(
                    (m) => m.id !== where.id
                );
            },
            count: async () => 0,
            create: async () => ({ id: 'm9' }),
        },
        worldSession: { findFirst: async () => null },
        user: { upsert: vi.fn() },
        $transaction: h.transaction,
    };

    h.transaction.mockImplementation(async (run: (tx: object) => unknown) => {
        const before = { ...h.campaign };

        try {
            return await run(db);
        } catch (error) {
            h.campaign = before;
            throw error;
        }
    });

    return { prisma: db };
});

import * as inviteCode from '@/app/api/campaigns/[id]/invite-code/route';
import * as member from '@/app/api/campaigns/[id]/members/[memberId]/route';
import * as join from '@/app/api/campaigns/join/route';

const clash = () =>
    new Prisma.PrismaClientKnownRequestError('clash', {
        code: 'P2002',
        clientVersion: 'x',
        meta: { target: ['inviteCode'] },
    });

const post = (body?: unknown) =>
    new Request('http://x', { method: 'POST', body: JSON.stringify(body) });

const joinWith = (code: string) => join.POST(post({ inviteCode: code }));

const rotate = () =>
    inviteCode.POST(post(), { params: Promise.resolve({ id: 'c1' }) });

const remove = () =>
    member.DELETE(new Request('http://x', { method: 'DELETE' }), {
        params: Promise.resolve({ id: 'c1', memberId: 'm1' }),
    });

const applyUpdate = async ({ data }: { data: { inviteCode?: string } }) => {
    if (data.inviteCode) h.campaign.inviteCode = data.inviteCode;

    return { ...h.campaign };
};

const codeUpdates = () =>
    h.updateCampaign.mock.calls.filter(([args]) => args.data.inviteCode);

beforeEach(() => {
    vi.clearAllMocks();
    h.campaign = {
        id: 'c1',
        kind: CampaignKind.CAMPAIGN,
        status: 'active',
        demoOwnerId: null,
        dmUserId: 'dm',
        contentVersion: 1,
        inviteCode: OLD_CODE,
        members: [
            { id: 'm0', userId: 'dm', role: CampaignRole.DM },
            { id: 'm1', userId: 'p1', role: CampaignRole.PLAYER },
        ],
    };
    h.updateCampaign.mockReset().mockImplementation(applyUpdate);
    h.requireDM.mockResolvedValue({ userId: 'dm' });
});

describe('DELETE /campaigns/:id/members/:memberId invite code', () => {
    it('the removed player cannot rejoin with the old code', async () => {
        expect((await remove()).status).toBe(200);
        expect(h.campaign.members.map((m) => m.userId)).toEqual(['dm']);
        expect((await joinWith(OLD_CODE)).status).toBe(404);
        expect((await joinWith(h.campaign.inviteCode)).status).toBe(200);
    });

    it('a clash retries the whole transaction', async () => {
        h.updateCampaign.mockRejectedValueOnce(clash());

        expect((await remove()).status).toBe(200);
        expect(h.transaction).toHaveBeenCalledTimes(2);
        expect(h.campaign.members.map((m) => m.userId)).toEqual(['dm']);
        expect(h.campaign.inviteCode).not.toBe(OLD_CODE);
    });
});

describe('POST /campaigns/:id/invite-code', () => {
    it('returns the new code, kills the old one and drops the cached lists', async () => {
        h.campaign.members = h.campaign.members.filter((m) => m.id !== 'm1');

        const res = await rotate();

        expect(res.status).toBe(200);

        const { inviteCode: code } = await res.json();

        expect(code).toBe(h.campaign.inviteCode);
        expect(code).not.toBe(OLD_CODE);
        expect(h.kvDel).toHaveBeenCalledWith('campaigns:dm');
        expect((await joinWith(OLD_CODE)).status).toBe(404);
        expect((await joinWith(code)).status).toBe(200);
    });

    it('does not bump the content version', async () => {
        await rotate();

        expect(h.updateCampaign).toHaveBeenCalledTimes(1);
        expect(codeUpdates()).toHaveLength(1);
    });

    it('a player gets 403 and the code stays', async () => {
        h.requireDM.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        expect((await rotate()).status).toBe(403);
        expect(h.campaign.inviteCode).toBe(OLD_CODE);
    });

    it.each([
        ['demo copy', { demoOwnerId: 'dm' }, API_ERRORS.DEMO_NOT_JOINABLE],
        [
            'template',
            { kind: CampaignKind.TEMPLATE },
            API_ERRORS.TEMPLATE_NOT_JOINABLE,
        ],
    ])('%s — 403', async (_name, patch, error) => {
        Object.assign(h.campaign, patch);

        const res = await rotate();

        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({ error });
        expect(h.updateCampaign).not.toHaveBeenCalled();
    });

    it('a clash retries the whole transaction', async () => {
        h.updateCampaign.mockRejectedValueOnce(clash());

        expect((await rotate()).status).toBe(200);
        expect(h.transaction).toHaveBeenCalledTimes(2);
    });

    it('gives up after the attempt limit', async () => {
        h.updateCampaign.mockRejectedValue(clash());

        expect((await rotate()).status).toBeGreaterThanOrEqual(400);
        expect(h.transaction).toHaveBeenCalledTimes(INVITE_CODE_ATTEMPTS);
        expect(h.campaign.inviteCode).toBe(OLD_CODE);
    });

    it('does not retry other errors', async () => {
        h.updateCampaign.mockRejectedValue(new Error('down'));

        expect((await rotate()).status).toBe(500);
        expect(h.transaction).toHaveBeenCalledTimes(1);
    });
});
