import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    user: { upsert: vi.fn() },
    campaign: { create: vi.fn() },
    $transaction: vi.fn(),
}));

const kvDel = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/server/campaigns/lifecycle/campaign-limit', () => ({
    assertCampaignQuotaLocked: vi.fn(),
    assertCanCreateCampaign: vi.fn(),
    canCreateCampaign: vi.fn().mockResolvedValue(true),
}));
vi.mock('@/lib/cache/kv', () => ({ kvDel, kvGet: vi.fn(), kvSet: vi.fn() }));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireAuthUser: vi.fn(async () => ({
        userId: 'u1',
        authUser: { id: 'u1', email: 'u1@x.y' },
    })),
}));

import { POST } from '@/app/api/campaigns/route';

const clash = (target: string) =>
    new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: '6',
        meta: { target: [target] },
    });

const create = () =>
    POST(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify({
                name: 'Кампанія',
                system: { key: 'homm' },
            }),
        })
    );

describe('POST /campaigns', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        db.$transaction.mockImplementation(async (cb) => cb(db));
    });

    it('створює користувача через upsert, код — 6 символів, скидає кеш списку', async () => {
        db.campaign.create.mockResolvedValue({ id: 'c1' });

        expect((await create()).status).toBe(200);
        expect(db.user.upsert).toHaveBeenCalledTimes(1);
        expect(db.campaign.create.mock.calls[0][0].data.inviteCode).toMatch(
            /^[0-9A-Z]{6}$/
        );
        expect(kvDel).toHaveBeenCalledWith('campaigns:u1');
    });

    it('без шаблону й без system — 400, кампанія не створюється', async () => {
        const res = await POST(
            new Request('http://x', {
                method: 'POST',
                body: JSON.stringify({ name: 'Кампанія' }),
            })
        );

        expect(res.status).toBe(400);
        expect(db.campaign.create).not.toHaveBeenCalled();
    });

    it('колізія коду запрошення — повтор з новим кодом', async () => {
        db.campaign.create
            .mockRejectedValueOnce(clash('inviteCode'))
            .mockResolvedValue({ id: 'c1' });

        expect((await create()).status).toBe(200);
        expect(db.campaign.create).toHaveBeenCalledTimes(2);
    });

    it('інша унікальна колізія не повторюється', async () => {
        db.campaign.create.mockRejectedValue(clash('name'));

        expect((await create()).status).not.toBe(200);
        expect(db.campaign.create).toHaveBeenCalledTimes(1);
    });
});
