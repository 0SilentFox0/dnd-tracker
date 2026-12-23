import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createRequest, getResponseJson, getResponseStatus } from './helpers';

import { DELETE } from '@/app/api/campaigns/[id]/route';
import { kvDel } from '@/lib/cache/kv';
import { invalidateAllReference } from '@/lib/cache/tags';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: vi.fn(),
    requireDM: vi.fn(),
}));
vi.mock('@/lib/cache/kv', () => ({
    kvDel: vi.fn(),
    kvGet: vi.fn(),
    kvSet: vi.fn(),
}));
vi.mock('@/lib/cache/tags', async (orig) => ({
    ...(await orig<typeof import('@/lib/cache/tags')>()),
    invalidateAllReference: vi.fn(),
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        $transaction: async (callback: (tx: object) => unknown) =>
            callback({
                $queryRaw: async () => [{ id: 'c1' }],
                campaign: { update: async () => ({ contentVersion: 1 }) },
            }),
        campaign: { delete: vi.fn(), findUnique: vi.fn() },
        campaignContentHide: { deleteMany: vi.fn() },
        campaignMember: { findMany: vi.fn() },
    },
}));

const call = async () => {
    return DELETE(
        createRequest('http://localhost/api/campaigns/c1', {
            method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'c1' }) }
    );
};

describe('DELETE /api/campaigns/[id]', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.campaign.findUnique).mockResolvedValue({
            dmUserId: 'dm-1',
        } as never);
    });

    it('DM видаляє кампанію й скидає кеші', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'dm-1',
            isDM: true,
        } as never);
        vi.mocked(prisma.campaignMember.findMany).mockResolvedValue([
            { userId: 'dm-1' },
            { userId: 'p1' },
        ] as never);

        const response = await call();

        expect(await getResponseStatus(response)).toBe(200);
        expect(await getResponseJson(response)).toEqual({ success: true });
        expect(prisma.campaign.delete).toHaveBeenCalledWith({
            where: { id: 'c1' },
        });
        expect(kvDel).toHaveBeenCalledWith('campaigns:dm-1');
        expect(kvDel).toHaveBeenCalledWith('campaigns:p1');
        expect(invalidateAllReference).toHaveBeenCalledWith('c1');
    });

    it('refuses a co-DM who does not own the campaign', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'co-dm',
            isDM: true,
        } as never);

        const response = await call();

        expect(await getResponseStatus(response)).toBe(403);
        expect(await getResponseJson(response)).toMatchObject({
            error: API_ERRORS.FORBIDDEN,
        });
        expect(prisma.campaign.delete).not.toHaveBeenCalled();
        expect(kvDel).not.toHaveBeenCalled();
    });

    it.each([
        [401, 'без сесії'],
        [403, 'гравець або DM іншої кампанії'],
    ])('повертає %i (%s) і нічого не видаляє', async (status) => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status })
        );

        const response = await call();

        expect(await getResponseStatus(response)).toBe(status);
        expect(prisma.campaign.delete).not.toHaveBeenCalled();
        expect(kvDel).not.toHaveBeenCalled();
    });
});
