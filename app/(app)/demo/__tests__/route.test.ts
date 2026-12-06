import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../route';

const h = vi.hoisted(() => ({
    getSessionUserId: vi.fn(),
    ensureDemoCopy: vi.fn(),
    limit: vi.fn(),
}));

vi.mock('@/lib/server/demo/rate-limit', () => ({
    checkDemoRateLimit: h.limit,
}));

vi.mock('@/lib/auth', () => ({ getSessionUserId: h.getSessionUserId }));
vi.mock('@/lib/server/demo', () => ({ ensureDemoCopy: h.ensureDemoCopy }));

const call = (headers?: Record<string, string>) =>
    GET(new Request('http://x/demo', { headers }));

const locationOf = (res: Response) =>
    new URL(res.headers.get('location') ?? '', 'http://x');

describe('GET /demo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.limit.mockResolvedValue(null);
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('sends a guest to sign-in and back to /demo', async () => {
        h.getSessionUserId.mockResolvedValue(null);

        const res = await call();

        expect(res.status).toBe(307);
        expect(locationOf(res).pathname).toBe('/sign-in');
        expect(locationOf(res).searchParams.get('next')).toBe('/demo');
        expect(h.ensureDemoCopy).not.toHaveBeenCalled();
    });

    it('sends a rate-limited user to the campaigns list without building', async () => {
        h.getSessionUserId.mockResolvedValue('u1');
        h.limit.mockResolvedValue({ allowed: false });

        const res = await call();

        expect(locationOf(res).pathname).toBe('/campaigns');
        expect(h.ensureDemoCopy).not.toHaveBeenCalled();
    });

    it('does nothing for a router prefetch', async () => {
        h.getSessionUserId.mockResolvedValue('u1');

        const res = await call({ 'next-router-prefetch': '1' });

        expect(res.status).toBe(204);
        expect(h.ensureDemoCopy).not.toHaveBeenCalled();
    });

    it('redirects with a relative Location so the host never changes', async () => {
        h.getSessionUserId.mockResolvedValue('u1');
        h.ensureDemoCopy.mockResolvedValue({ campaignId: 'c1' });

        const res = await call();

        expect(res.headers.get('location')).toBe('/campaigns/c1');
    });

    it('redirects to the personal copy', async () => {
        h.getSessionUserId.mockResolvedValue('u1');
        h.ensureDemoCopy.mockResolvedValue({ campaignId: 'c1' });

        const res = await call();

        expect(h.ensureDemoCopy).toHaveBeenCalledWith('u1');
        expect(locationOf(res).pathname).toBe('/campaigns/c1');
    });

    it('falls back to the list with a notice on failure', async () => {
        h.getSessionUserId.mockResolvedValue('u1');
        h.ensureDemoCopy.mockRejectedValue(new Error('boom'));

        const res = await call();

        const url = locationOf(res);

        expect(url.pathname).toBe('/campaigns');
        expect(url.searchParams.get('notice')).toBe('demoFailed');
    });
});
