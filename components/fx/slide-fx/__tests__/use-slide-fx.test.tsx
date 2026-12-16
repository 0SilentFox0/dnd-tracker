// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SLIDE_EFFECTS } from '../slide-fx';
import type { SlideFxEffect } from '../types';
import { useSlideFx } from '../use-slide-fx';

import {
    type Recorder,
    stubCanvasContexts,
} from '@/lib/utils/canvas/__tests__/recording-canvas';
import * as ticker from '@/lib/utils/canvas/ticker';

const effect: SlideFxEffect = { id: 'a', kind: 'rain', intensity: 2 };

let contexts: { rec: Recorder }[];

beforeEach(() => {
    contexts = stubCanvasContexts();

    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(private cb: (e: unknown[]) => void) {}

            observe() {
                this.cb([{ contentRect: { width: 800, height: 450 } }]);
            }

            disconnect() {}
        }
    );
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const render = (running: boolean, effects: SlideFxEffect[] = [effect]) => {
    const canvas = document.createElement('canvas');

    return renderHook(
        (props: { effects: SlideFxEffect[] }) =>
            useSlideFx(canvas, props.effects, { running, density: 1 }),
        { initialProps: { effects } }
    );
};

describe('useSlideFx', () => {
    it('paints one frame and never subscribes when not running', () => {
        const subscribe = vi.spyOn(ticker, 'subscribe');

        render(false);

        expect(subscribe).not.toHaveBeenCalled();
        expect(
            contexts.some((c) => c.rec.calls.includes('clearRect'))
        ).toBe(true);
    });

    it('subscribes once when running and unsubscribes on unmount', () => {
        const off = vi.fn();

        const subscribe = vi.spyOn(ticker, 'subscribe').mockReturnValue(off);

        const { unmount } = render(true);

        expect(subscribe).toHaveBeenCalledTimes(1);

        unmount();

        expect(off).toHaveBeenCalled();
    });

    it('does not recreate sims for an equal-content new array', () => {
        const create = vi.spyOn(SLIDE_EFFECTS.rain, 'create');

        const { rerender } = render(false);

        const before = create.mock.calls.length;

        rerender({ effects: [{ ...effect }] });

        expect(create.mock.calls.length).toBe(before);
    });
});
