import { beforeEach, describe, expect, it, vi } from 'vitest';

const updateMany = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => ({ count: 1 })));

const trigger = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));

vi.mock('@/lib/db', () => ({
    prisma: { campaignShow: { findUnique: vi.fn(), updateMany } },
}));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: { trigger } }));
vi.mock('@/lib/pusher/safe-trigger', () => ({
    safePusherTrigger: (_p: unknown, channel: string, event: string, payload: unknown) =>
        trigger(channel, event, payload),
}));

import { publishShow, toShowState, writeShowState } from '../show-store';

import type { PuzzleState, ShowState } from '@/types/media/show';
import type { LiveStroke, SlideLayer } from '@/types/media/show-layers';

const stroke: LiveStroke = { id: 'stroke-001', color: 'gold', width: 'm', pts: [0.1, 0.1, 0.2, 0.2] };

const base: ShowState = {
    deckId: 'd1',
    deckTitle: 'T',
    slide: { id: 'slide-0001', imageUrl: 'https://a/1.webp' },
    nextImageUrl: null,
    audio: null,
    seq: 5,
};

const row = (slide: unknown) =>
    ({
        deckId: 'd1',
        deckTitle: 'T',
        slide,
        nextImageUrl: null,
        audio: null,
        battle: null,
        cover: null,
        curtain: false,
        world: null,
        trail: null,
        seq: 5,
    }) as never;

const written = () =>
    (updateMany.mock.calls.at(-1) as unknown as [{ data: { slide: Record<string, unknown> } }])[0].data.slide;

const payload = () =>
    (trigger.mock.calls.at(-1) as unknown as [string, string, Record<string, unknown>])[2];

beforeEach(() => {
    updateMany.mockClear();
    trigger.mockClear();
});

describe('show-store live state', () => {
    it('reads liveState into live', () => {
        const live = { ink: [stroke], flipped: ['layer-m001'] };

        expect(toShowState(row({ ...base.slide, liveState: live })).live).toEqual(live);
    });

    it('drops an invalid liveState with a warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        const state = toShowState(row({ ...base.slide, liveState: { ink: 'bad' } }));

        expect(state.live).toBeUndefined();
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    it('writes liveState inside slide and omits it when absent', async () => {
        await writeShowState('c1', { ...base, seq: 4 }, { ...base, live: { ink: [stroke] } });

        expect(written().liveState).toEqual({ ink: [stroke] });

        await writeShowState('c1', { ...base, seq: 4 }, base);

        expect(written()).not.toHaveProperty('liveState');
    });

    it('round-trips puzzle and live together', async () => {
        const puzzle: PuzzleState = {
            pieces: { p0: { x: 1, y: 2, rot: 0, place: 'tray', correct: false } },
            solved: false,
        };

        const state: ShowState = { ...base, puzzle, live: { ink: [stroke], flipped: ['layer-m001'] } };

        await writeShowState('c1', { ...base, seq: 4 }, state);

        expect(toShowState(row(written()))).toEqual(state);
    });
});

describe('publishShow with a delta', () => {
    const delta = { type: 'inkClear' as const };

    it('sends baseSeq and delta without the full state', async () => {
        await publishShow('c1', base, { delta: { baseSeq: 4, delta } });

        expect(payload()).toEqual({ campaignId: 'c1', seq: 5, baseSeq: 4, delta });
    });

    it('sends a signal for an oversized delta', async () => {
        const layers: SlideLayer[] = Array.from({ length: 24 }, (_, i) => ({
            id: `layer-${i}0000`,
            type: 'drawing',
            start: 'auto',
            shapes: Array.from({ length: 4 }, (_, j) => ({
                id: `shape-${i}-${j}`,
                kind: 'rect' as const,
                color: 'gold' as const,
                width: 'm' as const,
                box: { x: 0.1234, y: 0.1234, w: 0.2345, h: 0.2345 },
            })),
        }));

        await publishShow('c1', base, { delta: { baseSeq: 4, delta: { type: 'layers', layers } } });

        expect(payload()).toEqual({ campaignId: 'c1', seq: 5 });
    });

    it('sends a signal for a restricted slide', async () => {
        const restricted = { ...base, slide: { ...base.slide!, audience: ['h1'] } };

        await publishShow('c1', restricted, { delta: { baseSeq: 4, delta } });

        expect(payload()).toEqual({ campaignId: 'c1', seq: 5 });
    });

    it('without a delta still sends the full state', async () => {
        await publishShow('c1', base);

        expect(payload().show).toBeDefined();
    });
});
