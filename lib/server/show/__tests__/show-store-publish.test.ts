import { beforeEach, describe, expect, it, vi } from 'vitest';

const trigger = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => undefined));

vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: { trigger } }));
vi.mock('@/lib/pusher/safe-trigger', () => ({
    safePusherTrigger: (
        _p: unknown,
        channel: string,
        event: string,
        payload: unknown
    ) => trigger(channel, event, payload),
}));

import { publishShow } from '../show-store';

import type { ShowState, Slide } from '@/types/media/show';

const stateWith = (slide: Slide): ShowState => ({
    deckId: 'd1',
    deckTitle: 'T',
    slide,
    nextImageUrl: null,
    audio: null,
    seq: 5,
});

const drawing = (shapes: number): Slide => ({
    id: 'slide-0001',
    imageUrl: 'https://x/a.webp',
    layers: [
        {
            id: 'layer-a1',
            type: 'drawing',
            start: 'auto',
            shapes: Array.from({ length: shapes }, (_, i) => ({
                id: `shape-${i}`,
                kind: 'rect' as const,
                color: 'gold' as const,
                width: 'm' as const,
                box: { x: 0.1234, y: 0.1234, w: 0.2345, h: 0.2345 },
            })),
        },
    ],
});

const payload = () =>
    (
        trigger.mock.calls.at(-1) as unknown as [
            string,
            string,
            Record<string, unknown>,
        ]
    )[2];

describe('publishShow size guard', () => {
    beforeEach(() => trigger.mockClear());

    it('sends the signal only for a heavy slide', async () => {
        const heavy = stateWith(drawing(90));

        expect(JSON.stringify(heavy).length).toBeGreaterThan(8000);

        await publishShow('c1', heavy);

        expect(payload()).toEqual({ campaignId: 'c1', seq: 5 });
    });

    it('counts UTF-8 bytes, not chars', async () => {
        const cyrillic = stateWith({
            id: 'slide-0001',
            imageUrl: 'https://x/a.webp',
            caption: '\u044f'.repeat(4500),
        });

        const json = JSON.stringify(cyrillic);

        expect(json.length).toBeLessThan(8000);
        expect(Buffer.byteLength(json)).toBeGreaterThan(8000);

        await publishShow('c1', cyrillic);

        expect(payload()).toEqual({ campaignId: 'c1', seq: 5 });
    });

    it('inlines a small slide', async () => {
        await publishShow('c1', stateWith(drawing(2)));

        expect(payload()).toHaveProperty('show');
    });
});
