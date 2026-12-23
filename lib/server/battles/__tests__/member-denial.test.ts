import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { defaultPipelineDeps } from '@/lib/server/battles/pipeline-deps';

const db = vi.hoisted(() => ({
    member: vi.fn(),
    campaign: vi.fn(),
    scene: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaignMember: { findUnique: db.member },
        campaign: { findUnique: db.campaign },
        battleScene: { findFirst: db.scene },
    },
}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: {} }));

const args = { battleId: 'b1', campaignId: 'c1', userId: 'u1' };

const denial = () => defaultPipelineDeps.memberDenial?.(args);

beforeEach(() => {
    vi.clearAllMocks();
});

describe('memberDenial', () => {
    it('a member costs one read by the unique membership key', async () => {
        db.member.mockResolvedValue({ id: 'm1' });

        await expect(denial()).resolves.toBeNull();
        expect(db.member).toHaveBeenCalledWith({
            where: { campaignId_userId: { campaignId: 'c1', userId: 'u1' } },
            select: { id: true },
        });
        expect(db.campaign).not.toHaveBeenCalled();
        expect(db.scene).not.toHaveBeenCalled();
    });

    it.each([
        ['no campaign', null, 404, API_ERRORS.CAMPAIGN_NOT_FOUND],
        ['no such battle', { battles: [] }, 404, API_ERRORS.NOT_FOUND],
        [
            'a foreign battle',
            { battles: [{ id: 'b1' }] },
            403,
            API_ERRORS.FORBIDDEN,
        ],
    ])(
        'an outsider gets the status of the locked path: %s',
        async (_, campaign, status, message) => {
            db.member.mockResolvedValue(null);
            db.campaign.mockResolvedValue(campaign);

            await expect(denial()).resolves.toMatchObject({ status, message });
        }
    );
});
