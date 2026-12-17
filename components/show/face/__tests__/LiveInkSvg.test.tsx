// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LiveInkSvg } from '../LiveInkSvg';

import type { EphemeralInkStore } from '@/lib/hooks/show/live/ephemeral-ink-store';
import type { InkStroke } from '@/lib/utils/show/layers/live-ink';

const ticker = vi.hoisted(() => ({
    subscribe: vi.fn(),
    unsub: vi.fn(),
}));

vi.mock('@/lib/utils/canvas/ticker', () => ({
    subscribe: (...a: unknown[]) => {
        ticker.subscribe(...a);

        return ticker.unsub;
    },
}));

afterEach(() => {
    cleanup();
    ticker.subscribe.mockClear();
    ticker.unsub.mockClear();
});

const stroke = (over: Partial<InkStroke> = {}, at = 0): InkStroke => ({
    id: 'k1',
    mode: 'laser',
    color: 'ember',
    width: 'm',
    chunks: [{ i: 0, at, pts: [0.1, 0.1, 0.5, 0.5] }],
    lastAt: at,
    own: false,
    ...over,
});

const inkOf = (strokes: InkStroke[]): EphemeralInkStore => ({
    getSnapshot: () => ({ strokes, strike: null }),
    subscribe: () => () => undefined,
    receive: () => undefined,
    local: () => undefined,
    setSlide: () => undefined,
    syncStored: () => undefined,
    dispose: () => undefined,
});

describe('LiveInkSvg', () => {
    it('renders nothing when there is no ink', () => {
        const { container } = render(
            <LiveInkSvg
                ink={{ stored: [], ink: inkOf([]) }}
                aspect={2}
                motion={{ stretch: true }}
            />
        );

        expect(container.firstChild).toBeNull();
    });

    it('a laser stroke carries the laser class, a marker does not', () => {
        const { container } = render(
            <LiveInkSvg
                ink={{
                    stored: [],
                    ink: inkOf([
                        stroke(),
                        stroke({ id: 'k2', mode: 'marker', color: 'gold' }),
                    ]),
                }}
                aspect={2}
                motion={{ stretch: false }}
            />
        );

        expect(
            container.querySelector('[data-stroke-id="k1"]')?.getAttribute('class')
        ).toBe('show-laser');
        expect(
            container.querySelector('[data-stroke-id="k2"]')?.getAttribute('class')
        ).toBeNull();
        expect(ticker.subscribe).not.toHaveBeenCalled();
    });

    it('a growing stroke subscribes to the ticker and unsubscribes when done', () => {
        const growingStroke = stroke({}, Date.now() + 60_000);

        const { unmount, rerender } = render(
            <LiveInkSvg
                ink={{ stored: [], ink: inkOf([growingStroke]) }}
                aspect={2}
                motion={{ stretch: true }}
            />
        );

        expect(ticker.subscribe).toHaveBeenCalledWith(expect.any(Function), {
            fps: 30,
        });

        rerender(
            <LiveInkSvg
                ink={{ stored: [], ink: inkOf([]) }}
                aspect={2}
                motion={{ stretch: true }}
            />
        );
        expect(ticker.unsub).toHaveBeenCalled();
        unmount();
    });
});
