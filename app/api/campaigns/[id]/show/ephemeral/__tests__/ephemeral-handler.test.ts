import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireDM: vi.fn(),
    checkRateLimit: vi.fn(),
    safePusherTrigger: vi.fn(async () => undefined),
    prisma: {},
}));

vi.mock('@/lib/server/show/ephemeral-access', () => ({
    requireDMForRelay: mocks.requireDM,
}));
vi.mock('@/lib/utils/api/rate-limit', async (orig) => ({
    ...(await orig<object>()),
    checkRateLimit: mocks.checkRateLimit,
    rateLimitResponse: () => NextResponse.json({ error: 'rate' }, { status: 429 }),
}));
vi.mock('@/lib/pusher/safe-trigger', () => ({ safePusherTrigger: mocks.safePusherTrigger }));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: { name: 'pusher' } }));
vi.mock('@/lib/db', () => ({ prisma: mocks.prisma }));

import { relayShowEphemeral } from '../ephemeral-handler';

const send = (body: unknown) =>
    relayShowEphemeral(
        new Request('http://x/api/campaigns/c1/show/ephemeral', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
        'c1'
    );

const strike = { type: 'strike', slideId: 'slide-0001', layerId: 'layer-001' };

beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireDM.mockResolvedValue({ userId: 'u1', isDM: true });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
});

describe('relayShowEphemeral', () => {
    it('rejects a player', async () => {
        mocks.requireDM.mockResolvedValue(NextResponse.json({ error: 'x' }, { status: 403 }));

        expect((await send(strike)).status).toBe(403);
        expect(mocks.safePusherTrigger).not.toHaveBeenCalled();
    });

    it('answers 429 when rate limited', async () => {
        mocks.checkRateLimit.mockResolvedValue({ allowed: false });

        expect((await send(strike)).status).toBe(429);
    });

    it('answers 400 for an oversized chunk', async () => {
        const res = await send({
            type: 'ink',
            slideId: 'slide-0001',
            strokeId: 'stroke-001',
            i: 0,
            mode: 'laser',
            color: 'ember',
            width: 'm',
            pts: Array.from({ length: 130 }, () => 0.5),
        });

        expect(res.status).toBe(400);
        expect(mocks.safePusherTrigger).not.toHaveBeenCalled();
    });

    it('relays a valid strike on the show channel without touching the db', async () => {
        const res = await send(strike);

        expect(res.status).toBe(200);
        expect(mocks.safePusherTrigger).toHaveBeenCalledWith(
            { name: 'pusher' },
            'private-show-c1',
            'show-ephemeral',
            strike,
            { action: 'show ephemeral' }
        );
    });
});
