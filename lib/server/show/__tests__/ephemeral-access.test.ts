import { NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireAuth: vi.fn(),
    requireDM: vi.fn(),
}));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireAuth: mocks.requireAuth,
    requireDM: mocks.requireDM,
}));

const load = async () => (await import('../ephemeral-access')).requireDMForRelay;

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    mocks.requireAuth.mockReset();
    mocks.requireDM.mockReset();
    mocks.requireAuth.mockResolvedValue({ userId: 'u1' });
    mocks.requireDM.mockResolvedValue({ userId: 'u1', isDM: true });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('requireDMForRelay', () => {
    it('two calls within 30 s check the DM once', async () => {
        const relay = await load();

        expect(await relay('c1')).toEqual({ userId: 'u1' });
        vi.advanceTimersByTime(29_000);
        expect(await relay('c1')).toEqual({ userId: 'u1' });
        expect(mocks.requireDM).toHaveBeenCalledTimes(1);
    });

    it('checks again after the TTL', async () => {
        const relay = await load();

        await relay('c1');
        vi.advanceTimersByTime(30_001);
        await relay('c1');

        expect(mocks.requireDM).toHaveBeenCalledTimes(2);
    });

    it('never caches a refusal', async () => {
        const relay = await load();

        mocks.requireDM.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect(((await relay('c1')) as NextResponse).status).toBe(403);
        expect(((await relay('c1')) as NextResponse).status).toBe(403);
        expect(mocks.requireDM).toHaveBeenCalledTimes(2);
    });

    it('keeps a separate entry per campaign', async () => {
        const relay = await load();

        await relay('c1');
        await relay('c2');
        await relay('c2');

        expect(mocks.requireDM).toHaveBeenCalledTimes(2);
        expect(mocks.requireDM).toHaveBeenLastCalledWith('c2');
    });

    it('returns 401 without a session and skips the DM check', async () => {
        const relay = await load();

        mocks.requireAuth.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 401 })
        );

        expect(((await relay('c1')) as NextResponse).status).toBe(401);
        expect(mocks.requireDM).not.toHaveBeenCalled();
    });
});
