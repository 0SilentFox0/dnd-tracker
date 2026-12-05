import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../route';

import { DemoCopyForbiddenError } from '@/lib/server/demo/errors';

const h = vi.hoisted(() => ({
    requireDM: vi.fn(),
    resetDemoCopy: vi.fn(),
    invalidate: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: h.requireDM }));
vi.mock('@/lib/server/demo', async () => ({
    ...(await vi.importActual<object>('@/lib/server/demo/errors')),
    resetDemoCopy: h.resetDemoCopy,
}));
vi.mock('@/lib/cache/tags', () => ({ invalidateAllReference: h.invalidate }));

const call = () =>
    POST(new Request('http://localhost/api'), {
        params: Promise.resolve({ id: 'c1' }),
    });

describe('POST /api/campaigns/[id]/demo/reset', () => {
    beforeEach(() => vi.clearAllMocks());

    it('passes through an auth failure', async () => {
        h.requireDM.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 401 })
        );

        expect((await call()).status).toBe(401);
        expect(h.resetDemoCopy).not.toHaveBeenCalled();
    });

    it('rejects a non-DM', async () => {
        h.requireDM.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await call()).status).toBe(403);
    });

    it('answers 404 when the campaign is not the caller demo copy', async () => {
        h.requireDM.mockResolvedValue({ userId: 'u1' });
        h.resetDemoCopy.mockRejectedValue(new DemoCopyForbiddenError());

        expect((await call()).status).toBe(404);
    });

    it('resets for the owner', async () => {
        h.requireDM.mockResolvedValue({ userId: 'u1' });
        h.resetDemoCopy.mockResolvedValue(undefined);

        const res = await call();

        expect(res.status).toBe(200);
        expect(h.resetDemoCopy).toHaveBeenCalledWith({
            campaignId: 'c1',
            userId: 'u1',
        });
        expect(h.invalidate).toHaveBeenCalledWith('c1');
    });
});
