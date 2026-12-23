import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ requireCampaignAccess: vi.fn() }));

const db = vi.hoisted(() => ({ artifact: { findMany: vi.fn() } }));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/utils/api/api-auth', async (orig) => ({
    ...(await orig<object>()),
    requireCampaignAccess: auth.requireCampaignAccess,
}));

import { GET } from '@/app/api/campaigns/[id]/artifacts/refs/route';

const ctx = { params: Promise.resolve({ id: 'c1' }) };

describe('GET /artifacts/refs', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        auth.requireCampaignAccess.mockResolvedValue({ userId: 'player' });
        db.artifact.findMany.mockResolvedValue([
            { slug: 'srd_dagger', name: 'Dagger', icon: null },
        ]);
    });

    it('selects only slug, name and icon and is open to players', async () => {
        const res = await GET(new Request('http://x'), ctx);

        expect(auth.requireCampaignAccess).toHaveBeenCalledWith('c1', false);
        expect(db.artifact.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1', slug: { not: null } },
            select: { slug: true, name: true, icon: true },
        });
        expect(res.headers.get('Cache-Control')).toBe('private, no-store');
        expect(await res.json()).toEqual([
            { slug: 'srd_dagger', name: 'Dagger', icon: null },
        ]);
    });

    it('refuses a non-member without reading artifacts', async () => {
        auth.requireCampaignAccess.mockResolvedValue(
            NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        );

        expect((await GET(new Request('http://x'), ctx)).status).toBe(403);
        expect(db.artifact.findMany).not.toHaveBeenCalled();
    });
});
