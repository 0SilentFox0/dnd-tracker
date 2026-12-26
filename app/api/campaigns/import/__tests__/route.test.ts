import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../route';

import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { emptyBundle } from '@/lib/server/templates/bundle';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuthUser: vi.fn(async () => ({ userId: 'u', authUser: {} })),
}));
vi.mock('@/lib/server/users/db-user', () => ({ ensureDbUser: vi.fn() }));
vi.mock('@/lib/server/campaigns/lifecycle/campaign-limit', () => ({
    assertCanCreateCampaign: vi.fn(),
}));
vi.mock('@/lib/cache/campaign-list', () => ({
    invalidateCampaignLists: vi.fn(),
}));
vi.mock('@/lib/server/campaigns/lifecycle/create-campaign', () => ({
    createCampaignFromBundle: vi.fn(async () => ({
        campaign: { id: 'c' },
        warnings: [],
    })),
}));

const payload = (creditsMb: number) =>
    JSON.stringify({
        name: 'Big',
        bundle: {
            ...emptyBundle(),
            units: Array.from({ length: creditsMb }, (_, i) => ({
                id: `c${String(i).padStart(24, '0')}`,
                description: 'x'.repeat(1024 * 1024),
            })),
        },
    });

const gzipRequest = (body: string) =>
    new Request('http://localhost/api/campaigns/import', {
        method: 'POST',
        headers: { 'content-type': 'application/gzip' },
        body: new Uint8Array(gzipSync(body)),
    });

describe('POST /api/campaigns/import', () => {
    beforeEach(() => vi.mocked(createCampaignFromBundle).mockClear());

    it('accepts a compressed bundle larger than the platform body limit', async () => {
        const response = await POST(gzipRequest(payload(6)));

        expect(response.status).toBe(200);
        expect(createCampaignFromBundle).toHaveBeenCalledOnce();
    });

    it('refuses a compressed bundle that unpacks past the bundle limit', async () => {
        const response = await POST(gzipRequest(payload(17)));

        expect(response.status).toBe(413);
        expect(createCampaignFromBundle).not.toHaveBeenCalled();
    });

    it('answers 400 to a broken archive', async () => {
        const response = await POST(
            new Request('http://localhost/api/campaigns/import', {
                method: 'POST',
                headers: { 'content-type': 'application/gzip' },
                body: 'not gzip',
            })
        );

        expect(response.status).toBe(400);
    });
});
