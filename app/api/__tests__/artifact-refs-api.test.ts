import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ requireCampaignAccess: vi.fn() }));

const db = vi.hoisted(() => ({ artifact: { findMany: vi.fn() } }));

const kit = vi.hoisted(() => ({ kitArtifacts: vi.fn() }));

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/systems/registry', () => ({
    systemServerOf: () => ({ drafts: kit }),
}));
vi.mock('@/lib/utils/api/api-auth', async (orig) => ({
    ...(await orig<object>()),
    requireCampaignAccess: auth.requireCampaignAccess,
}));

import { GET } from '@/app/api/campaigns/[id]/artifacts/refs/route';

const ctx = { params: Promise.resolve({ id: 'c1' }) };

const ref = (slug: string) => ({ slug, name: slug, icon: null });

const row = (slug: string, item?: { unique: boolean }) => ({
    ...ref(slug),
    modifiers: item
        ? [{ type: 'itemStats', value: JSON.stringify(item) }]
        : [],
});

const asViewer = (isDM: boolean) =>
    auth.requireCampaignAccess.mockResolvedValue({
        isDM,
        campaign: { id: 'c1', rules: {} },
    });

describe('GET /artifacts/refs', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        asViewer(false);
        kit.kitArtifacts.mockResolvedValue(['own_relic']);
        db.artifact.findMany.mockResolvedValue([
            row('srd_dagger', { unique: false }),
            row('own_relic'),
            row('flame_tongue'),
        ]);
    });

    const get = async () => {
        const res = await GET(new Request('http://x'), ctx);

        expect(res.headers.get('Cache-Control')).toBe('private, no-store');

        return res.json();
    };

    it('gives a player slug, name and icon of common gear and of offered kit items only', async () => {
        expect(await get()).toEqual([ref('srd_dagger'), ref('own_relic')]);
        expect(auth.requireCampaignAccess).toHaveBeenCalledWith('c1', false);
    });

    it('gives the DM the whole catalogue without reading item stats', async () => {
        asViewer(true);
        db.artifact.findMany.mockResolvedValue([ref('flame_tongue')]);

        expect(await get()).toEqual([ref('flame_tongue')]);
        expect(db.artifact.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1', slug: { not: null } },
            select: { slug: true, name: true, icon: true },
        });
    });

    it('refuses a non-member without reading artifacts', async () => {
        auth.requireCampaignAccess.mockResolvedValue(
            NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        );

        expect((await GET(new Request('http://x'), ctx)).status).toBe(403);
        expect(db.artifact.findMany).not.toHaveBeenCalled();
    });
});
