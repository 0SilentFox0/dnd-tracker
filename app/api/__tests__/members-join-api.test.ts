import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CampaignRole } from '@/lib/constants/campaign/campaigns';

const db = vi.hoisted(() => ({
    $transaction: async (callback: (tx: object) => unknown) =>
        callback({
            $queryRaw: async () => [{ id: 'c1' }],
            $executeRaw: async () => 0,
            campaign: {
                update: async () => ({ contentVersion: 1 }),
                findUnique: (args: unknown) => db.campaign.findUnique(args),
            },
            campaignMember: {
                count: async () => 0,
                create: (args: unknown) => db.campaignMember.create(args),
            },
        }),
    campaign: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    campaignMember: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        deleteMany: vi.fn(),
        updateMany: vi.fn(),
    },
    user: { upsert: vi.fn() },
}));

const auth = vi.hoisted(() => ({
    requireAuthUser: vi.fn(),
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));

const kvDel = vi.hoisted(() => vi.fn());

const rate = vi.hoisted(() => ({ checkRateLimit: vi.fn() }));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/cache/kv', () => ({ kvDel }));
vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: vi.fn(),
}));
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<object>()),
    checkRateLimit: rate.checkRateLimit,
}));
vi.mock('@/lib/utils/api/api-auth', async (orig) => ({
    ...(await orig<object>()),
    requireAuthUser: auth.requireAuthUser,
    requireDM: auth.requireDM,
    requireCampaignAccess: auth.requireCampaignAccess,
}));

import * as member from '@/app/api/campaigns/[id]/members/[memberId]/route';
import * as members from '@/app/api/campaigns/[id]/members/route';
import * as join from '@/app/api/campaigns/join/route';

const forbidden = () =>
    NextResponse.json({ error: 'Forbidden' }, { status: 403 });

const ctxMember = { params: Promise.resolve({ id: 'c1', memberId: 'm1' }) };

const removeMember = () =>
    member.DELETE(new Request('http://x', { method: 'DELETE' }), ctxMember);

const joinWith = (inviteCode: string) =>
    join.POST(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify({ inviteCode }),
        })
    );

describe('DELETE /campaigns/:id/members/:memberId', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auth.requireDM.mockResolvedValue({ userId: 'dm' });
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c1',
            role: CampaignRole.PLAYER,
            userId: 'p1',
        });
        db.campaignMember.findMany.mockResolvedValue([
            { userId: 'dm' },
            { userId: 'p2' },
        ]);
    });

    it('гравцю — 403 без видалення', async () => {
        auth.requireDM.mockResolvedValue(forbidden());

        expect((await removeMember()).status).toBe(403);
        expect(db.campaignMember.deleteMany).not.toHaveBeenCalled();
    });

    it('учасник іншої кампанії — 404', async () => {
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c2',
            role: CampaignRole.PLAYER,
        });

        expect((await removeMember()).status).toBe(404);
        expect(db.campaignMember.deleteMany).not.toHaveBeenCalled();
    });

    it('DM не можна видалити — 400', async () => {
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c1',
            role: CampaignRole.DM,
        });

        expect((await removeMember()).status).toBe(400);
        expect(db.campaignMember.deleteMany).not.toHaveBeenCalled();
    });

    it('DM видаляє гравця і скидає кеш списків вилученого та решти учасників', async () => {
        expect((await removeMember()).status).toBe(200);
        expect(db.campaignMember.deleteMany).toHaveBeenCalledWith({
            where: { id: 'm1' },
        });
        expect(kvDel.mock.calls.map(([key]) => key).sort()).toEqual([
            'campaigns:dm',
            'campaigns:p1',
            'campaigns:p2',
        ]);
    });
});

describe('PATCH /campaigns/:id/members/:memberId', () => {
    const promote = (body: unknown = { role: 'dm' }) =>
        member.PATCH(
            new Request('http://x', {
                method: 'PATCH',
                body: JSON.stringify(body),
            }),
            ctxMember
        );

    beforeEach(() => {
        vi.clearAllMocks();
        auth.requireDM.mockResolvedValue({ userId: 'dm' });
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c1',
            userId: 'p1',
        });
    });

    it('гравцю — 403 без змін', async () => {
        auth.requireDM.mockResolvedValue(forbidden());

        expect((await promote()).status).toBe(403);
        expect(db.campaignMember.updateMany).not.toHaveBeenCalled();
    });

    it('учасник іншої кампанії — 404', async () => {
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c2',
            userId: 'p1',
        });

        expect((await promote()).status).toBe(404);
        expect(db.campaignMember.updateMany).not.toHaveBeenCalled();
    });

    it('невалідна роль — 400', async () => {
        expect((await promote({ role: 'owner' })).status).toBe(400);
        expect(db.campaignMember.updateMany).not.toHaveBeenCalled();
    });

    it('власник знімає права DM — роль player', async () => {
        db.campaign.findUnique.mockResolvedValue({ dmUserId: 'dm' });
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c1',
            userId: 'd2',
        });

        expect((await promote({ role: 'player' })).status).toBe(200);
        expect(db.campaignMember.updateMany).toHaveBeenCalledWith({
            where: { id: 'm1' },
            data: { role: CampaignRole.PLAYER },
        });
    });

    it('DM не власник не може знімати права — 403', async () => {
        db.campaign.findUnique.mockResolvedValue({ dmUserId: 'other' });

        expect((await promote({ role: 'player' })).status).toBe(403);
        expect(db.campaignMember.updateMany).not.toHaveBeenCalled();
    });

    it('власника не можна понизити — 400', async () => {
        db.campaign.findUnique.mockResolvedValue({ dmUserId: 'dm' });
        db.campaignMember.findUnique.mockResolvedValue({
            id: 'm1',
            campaignId: 'c1',
            userId: 'dm',
        });

        expect((await promote({ role: 'player' })).status).toBe(400);
        expect(db.campaignMember.updateMany).not.toHaveBeenCalled();
    });

    it('DM призначає учасника DM і скидає його кеш списку', async () => {
        expect((await promote()).status).toBe(200);
        expect(db.campaignMember.updateMany).toHaveBeenCalledWith({
            where: { id: 'm1' },
            data: { role: CampaignRole.DM },
        });
        expect(kvDel.mock.calls.map(([key]) => key)).toEqual(['campaigns:p1']);
    });
});

describe('POST /campaigns/join', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auth.requireAuthUser.mockResolvedValue({
            userId: 'u1',
            authUser: { id: 'u1', email: 'u1@x.y' },
        });
        db.campaign.findUnique.mockResolvedValue({
            id: 'c1',
            status: 'active',
            inviteCode: 'CODE',
            members: [{ userId: 'dm' }],
        });
        db.campaignMember.create.mockResolvedValue({ id: 'm9' });
        rate.checkRateLimit.mockResolvedValue({
            allowed: true,
            count: 1,
            limit: 10,
            retryAfterSeconds: 0,
        });
    });

    it('перевищений ліміт — 429 без запиту в БД', async () => {
        rate.checkRateLimit.mockResolvedValue({
            allowed: false,
            count: 11,
            limit: 10,
            retryAfterSeconds: 60,
        });

        expect((await joinWith('code')).status).toBe(429);
        expect(db.campaign.findUnique).not.toHaveBeenCalled();
    });

    it('ліміт рахується з memoryFallback', async () => {
        await joinWith('code');
        expect(rate.checkRateLimit).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: 'u1',
                scope: 'campaign-join',
                memoryFallback: true,
            })
        );
    });

    it('без сесії — 401', async () => {
        auth.requireAuthUser.mockResolvedValue(
            NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        );

        expect((await joinWith('code')).status).toBe(401);
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });

    it('невідомий код — 404', async () => {
        db.campaign.findUnique.mockResolvedValue(null);

        expect((await joinWith('nope')).status).toBe(404);
    });

    it('вже учасник — 400 без дубля', async () => {
        db.campaign.findUnique.mockResolvedValue({
            id: 'c1',
            status: 'active',
            members: [{ userId: 'u1' }],
        });

        expect((await joinWith('code')).status).toBe(400);
        expect(db.campaignMember.create).not.toHaveBeenCalled();
    });

    it('приєднує лише як гравця і скидає кеш списку кампаній', async () => {
        expect((await joinWith('code')).status).toBe(200);
        expect(db.campaignMember.create.mock.calls[0][0].data).toEqual({
            campaignId: 'c1',
            userId: 'u1',
            role: CampaignRole.PLAYER,
        });
        expect(kvDel).toHaveBeenCalledWith('campaigns:u1');
        expect(kvDel).toHaveBeenCalledWith('campaigns:dm');
        expect(db.user.upsert.mock.calls[0][0]).toMatchObject({
            where: { id: 'u1' },
            create: { id: 'u1', email: 'u1@x.y', displayName: 'u1' },
        });
    });
});

describe('GET /campaigns/:id/members', () => {
    const list = () =>
        members.GET(new Request('http://x'), {
            params: Promise.resolve({ id: 'c1' }),
        });

    beforeEach(() => {
        vi.clearAllMocks();
        db.campaignMember.findMany.mockResolvedValue([
            {
                role: CampaignRole.DM,
                user: { id: 'dm', displayName: 'Ведучий', email: 'dm@x.y' },
            },
            {
                role: CampaignRole.PLAYER,
                user: { id: 'u1', displayName: 'Гравець', email: 'u1@x.y' },
            },
        ]);
    });

    it('DM бачить email і роль кожного', async () => {
        auth.requireCampaignAccess.mockResolvedValue({
            userId: 'dm',
            isDM: true,
        });

        expect(await (await list()).json()).toEqual([
            { id: 'dm', displayName: 'Ведучий', role: 'dm', email: 'dm@x.y' },
            {
                id: 'u1',
                displayName: 'Гравець',
                role: 'player',
                email: 'u1@x.y',
            },
        ]);
    });

    it('гравець — без email', async () => {
        auth.requireCampaignAccess.mockResolvedValue({
            userId: 'u1',
            isDM: false,
        });

        expect(await (await list()).json()).toEqual([
            { id: 'dm', displayName: 'Ведучий', role: 'dm' },
            { id: 'u1', displayName: 'Гравець', role: 'player' },
        ]);
    });

    it('не учасник — 403', async () => {
        auth.requireCampaignAccess.mockResolvedValue(forbidden());

        expect((await list()).status).toBe(403);
        expect(db.campaignMember.findMany).not.toHaveBeenCalled();
    });
});
