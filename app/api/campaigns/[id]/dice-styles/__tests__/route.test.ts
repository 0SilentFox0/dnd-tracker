import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/campaigns/[id]/dice-styles/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import { getCampaignDiceStyles } from '@/lib/server/users/dice-style';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';

vi.mock('@/lib/utils/api/api-auth', () => ({ requireCampaignAccess: vi.fn() }));
vi.mock('@/lib/server/users/dice-style', () => ({
    getCampaignDiceStyles: vi.fn(),
}));

const call = () =>
    GET(new Request('http://x'), { params: Promise.resolve({ id: 'c1' }) });

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireCampaignAccess).mockResolvedValue({
        userId: 'u1',
        isDM: false,
    } as never);
});

describe('GET /api/campaigns/[id]/dice-styles', () => {
    it('passes a 403 from the access helper through', async () => {
        vi.mocked(requireCampaignAccess).mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        expect((await call()).status).toBe(403);
        expect(getCampaignDiceStyles).not.toHaveBeenCalled();
    });

    it('404 when the campaign is missing', async () => {
        vi.mocked(getCampaignDiceStyles).mockResolvedValue(null);

        expect((await call()).status).toBe(404);
    });

    it('200 with styles', async () => {
        const data = { dmUserId: 'd', styles: { u1: CLASSIC_DICE_STYLE } };

        vi.mocked(getCampaignDiceStyles).mockResolvedValue(data);

        const res = await call();

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual(data);
    });
});
