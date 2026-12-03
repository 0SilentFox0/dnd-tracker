import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withdrawDraft } from '../withdraw-draft';

import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/api-auth';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/lib/db', () => ({
    prisma: {
        character: {
            findUnique: vi.fn(),
            deleteMany: vi.fn(async () => ({ count: 1 })),
        },
    },
}));

const stored = (over: object = {}) =>
    ({
        campaignId: 'camp',
        controlledBy: 'u1',
        status: 'pending',
        ...over,
    }) as never;

describe('withdrawDraft', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(apiAuth.requireCampaignAccess).mockResolvedValue({
            userId: 'u1',
            campaign: { id: 'camp' },
        } as never);
    });

    it('author deletes a pending draft', async () => {
        vi.mocked(prisma.character.findUnique).mockResolvedValue(stored());

        const res = await withdrawDraft('camp', 'c1');

        expect(res.status).toBe(200);
        expect(prisma.character.deleteMany).toHaveBeenCalledWith({
            where: { id: 'c1', status: 'pending' },
        });
    });

    it('another user gets 403 and nothing is deleted', async () => {
        vi.mocked(prisma.character.findUnique).mockResolvedValue(
            stored({ controlledBy: 'u2' })
        );

        const res = await withdrawDraft('camp', 'c1');

        expect(res.status).toBe(403);
        expect(prisma.character.deleteMany).not.toHaveBeenCalled();
    });

    it('approved character is rejected', async () => {
        vi.mocked(prisma.character.findUnique).mockResolvedValue(
            stored({ status: 'approved' })
        );

        const res = await withdrawDraft('camp', 'c1');

        expect(res.status).toBe(400);
        expect(prisma.character.deleteMany).not.toHaveBeenCalled();
    });

    it('character of another campaign is 404/403', async () => {
        vi.mocked(prisma.character.findUnique).mockResolvedValue(
            stored({ campaignId: 'other' })
        );

        const res = await withdrawDraft('camp', 'c1');

        expect([403, 404]).toContain(res.status);
    });
});
