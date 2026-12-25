import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getResponseJson } from './helpers';

import * as mod from '@/app/api/campaigns/[id]/characters/[characterId]/notes/route';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/lib/db', () => {
    const db = {
        character: { findUnique: vi.fn(), updateMany: vi.fn() },
        characterKeptNote: { deleteMany: vi.fn() },
        $queryRaw: vi.fn(async () => []),
        $executeRaw: vi.fn(),
    };

    return {
        prisma: { ...db, $transaction: (fn: (tx: typeof db) => unknown) => fn(db) },
    };
});

const access = (userId: string, role: 'dm' | 'player') =>
    ({
        userId,
        isDM: role === 'dm',
        campaign: { id: 'camp', members: [{ userId, role }] },
    }) as never;

const put = async (notes: unknown) => {
    return mod.PUT(
        new Request('http://x', {
            method: 'PUT',
            body: JSON.stringify({ notes }),
        }),
        { params: Promise.resolve({ id: 'camp', characterId: 'ch' }) }
    ) as Promise<NextResponse>;
};

describe('PUT notes', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(prisma.character.findUnique).mockResolvedValue({
            campaignId: 'camp',
            controlledBy: 'owner',
        } as never);
    });

    it('власник зберігає обрізаний текст', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('owner', 'player')
        );

        const res = await put('  Купити мотузку  ');

        expect(res.status).toBe(200);
        expect(await getResponseJson(res)).toEqual({ notes: 'Купити мотузку' });
        expect(prisma.character.updateMany).toHaveBeenCalledWith({
            where: { id: 'ch' },
            data: { notes: 'Купити мотузку', notesAuthorId: 'owner' },
        });
    });

    it('порожній текст — null', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('owner', 'player')
        );
        expect(await getResponseJson(await put('   '))).toEqual({
            notes: null,
        });
    });

    it('ДМ, який не власник — 403', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('dm', 'dm')
        );
        expect((await put('x')).status).toBe(403);
        expect(prisma.character.updateMany).not.toHaveBeenCalled();
    });

    it('понад 5000 символів — 400', async () => {
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue(
            access('owner', 'player')
        );
        expect((await put('a'.repeat(5001))).status).toBe(400);
    });
});

vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
    withCampaignRuntimeWrite: async (
        _id: string,
        fn: (tx: unknown) => unknown
    ) => fn({ $queryRaw: async () => [], $executeRaw: async () => 1 }),
}));
