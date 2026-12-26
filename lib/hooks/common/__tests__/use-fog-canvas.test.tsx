// @vitest-environment happy-dom
import { useEffect, useRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFogCanvas } from '@/lib/hooks/common/canvas/useFogCanvas';
import type { FogPainter } from '@/lib/utils/canvas/fog/fog-canvas';

const ticks: ((now: number) => void)[] = [];

const unsubscribe = vi.fn();

vi.mock('@/lib/utils/canvas/ticker', () => ({
    subscribe: (fn: (now: number) => void) => {
        ticks.push(fn);

        return unsubscribe;
    },
}));

type Setup = (c: { canvas: HTMLCanvasElement }) => FogPainter | null;

const handle: { requestPaint: () => void } = { requestPaint: () => {} };

function Harness({ setup }: { setup: Setup }) {
    const ref = useRef<HTMLCanvasElement>(null);

    const requestPaint = useFogCanvas(ref, setup);

    useEffect(() => {
        handle.requestPaint = requestPaint;
    }, [requestPaint]);

    return <canvas ref={ref} />;
}

beforeEach(() => {
    ticks.length = 0;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        {} as CanvasRenderingContext2D
    );
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

describe('useFogCanvas', () => {
    it('does not subscribe when the painter is not animated', () => {
        render(<Harness setup={() => ({ animate: false, paint: vi.fn() })} />);

        expect(ticks).toHaveLength(0);
    });

    it('subscribes when animated and unsubscribes when paint returns false', () => {
        const paint = vi
            .fn<(now: number) => boolean>()
            .mockReturnValueOnce(true)
            .mockReturnValueOnce(false);

        render(<Harness setup={() => ({ animate: true, paint })} />);

        expect(ticks).toHaveLength(1);
        ticks[0](100);
        expect(unsubscribe).not.toHaveBeenCalled();
        ticks[0](500);
        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('skips setup when it returns null and repaints on demand', () => {
        const paint = vi.fn();

        const { rerender } = render(<Harness setup={() => null} />);

        expect(ticks).toHaveLength(0);
        handle.requestPaint();
        expect(paint).not.toHaveBeenCalled();
        rerender(<Harness setup={() => null} />);
    });

    it('requestPaint calls the active painter and unsubscribes on unmount', () => {
        const paint = vi.fn();

        const { unmount } = render(
            <Harness setup={() => ({ animate: true, paint })} />
        );

        handle.requestPaint();
        expect(paint).toHaveBeenCalledTimes(1);
        unmount();
        expect(unsubscribe).toHaveBeenCalled();
        handle.requestPaint();
        expect(paint).toHaveBeenCalledTimes(1);
    });
});
