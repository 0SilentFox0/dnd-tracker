import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    requireDM: vi.fn(),
    checkRateLimit: vi.fn(),
    readShowState: vi.fn(),
    publishShow: vi.fn(),
    applyAndWriteShowCommand: vi.fn(),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (fn: () => unknown) => void fn(),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: mocks.requireDM }));
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<object>()),
    checkRateLimit: mocks.checkRateLimit,
}));
vi.mock('@/lib/server/show/show-store', () => ({
    readShowState: mocks.readShowState,
    publishShow: mocks.publishShow,
}));
vi.mock('@/lib/server/show/command-service', () => ({
    applyAndWriteShowCommand: mocks.applyAndWriteShowCommand,
}));

import { commandShow } from '../show-handler';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/server/content/errors';
import type { ShowState } from '@/types/media/show';

const prev: ShowState = {
    deckId: 'd1',
    deckTitle: 'T',
    slide: { id: 'slide-0001', imageUrl: 'https://a/1.webp' },
    nextImageUrl: null,
    audio: null,
    seq: 4,
};

const send = (body: unknown) =>
    commandShow(
        new Request('http://x/api/campaigns/c1/show', {
            method: 'POST',
            body: JSON.stringify(body),
        }),
        'c1'
    );

const stroke = { id: 'stroke-001', color: 'gold', width: 'm', pts: [0.1, 0.1, 0.2, 0.2] };

beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireDM.mockResolvedValue({ userId: 'u1', isDM: true });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
    mocks.readShowState.mockResolvedValue(prev);
});

describe('commandShow live commands', () => {
    it('layer uses scope showLive, next uses show', async () => {
        mocks.applyAndWriteShowCommand.mockResolvedValue(prev);

        await send({ action: 'layer', layerId: 'layer-001', on: true });
        await send({ action: 'next' });

        const scopes = mocks.checkRateLimit.mock.calls.map(([a]) => a.scope);

        expect(scopes).toEqual(['showLive', 'show']);
    });

    it('a live command publishes a delta with baseSeq = prev.seq', async () => {
        const next = { ...prev, seq: 5, live: { ink: [stroke] } };

        mocks.applyAndWriteShowCommand.mockResolvedValue(next);

        const res = await send({ action: 'ink', slideId: 'slide-0001', stroke });

        expect(res.status).toBe(200);
        expect(mocks.publishShow).toHaveBeenCalledWith('c1', next, {
            delta: { baseSeq: 4, delta: { type: 'ink', stroke } },
        });
    });

    it('a non-live command publishes without a delta', async () => {
        const next = { ...prev, seq: 5, curtain: true as const };

        mocks.applyAndWriteShowCommand.mockResolvedValue(next);

        await send({ action: 'curtain', on: true });

        expect(mocks.publishShow).toHaveBeenCalledWith('c1', next, {});
    });

    it('a no-op live command publishes nothing', async () => {
        mocks.applyAndWriteShowCommand.mockResolvedValue(prev);

        await send({ action: 'inkClear' });

        expect(mocks.publishShow).not.toHaveBeenCalled();
    });

    it('an unknown layer answers 422 with the layer error key', async () => {
        mocks.applyAndWriteShowCommand.mockRejectedValue(
            new ContentError(API_ERRORS.SLIDE_LAYER_NOT_FOUND, 422)
        );

        const res = await send({ action: 'layer', layerId: 'nope', on: true });

        expect(res).toBeInstanceOf(NextResponse);
        expect(res.status).toBe(422);
        expect(await res.json()).toMatchObject({ error: 'errors.slideLayerNotFound' });
    });
});
