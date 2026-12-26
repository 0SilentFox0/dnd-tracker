// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useWebglContext } from '../useWebglContext';

const lose = (canvas: HTMLCanvasElement) => {
    const event = new Event('webglcontextlost', { cancelable: true });

    act(() => void canvas.dispatchEvent(event));

    return event;
};

const restore = (canvas: HTMLCanvasElement) => act(() => void canvas.dispatchEvent(new Event('webglcontextrestored')));

describe('useWebglContext', () => {
    it('asks for the context back and counts restores', () => {
        const canvas = document.createElement('canvas');

        const ref = { current: canvas };

        const { result } = renderHook(() => useWebglContext(ref));

        expect(result.current).toEqual({ lost: false, generation: 0 });

        expect(lose(canvas).defaultPrevented).toBe(true);
        expect(result.current).toEqual({ lost: true, generation: 0 });

        restore(canvas);
        expect(result.current).toEqual({ lost: false, generation: 1 });
    });

    it('changes even when both events land in one render', () => {
        const canvas = document.createElement('canvas');

        const { result } = renderHook(() => useWebglContext(canvas));

        act(() => {
            canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
            canvas.dispatchEvent(new Event('webglcontextrestored'));
        });

        expect(result.current).toEqual({ lost: false, generation: 1 });
    });

    it('follows a canvas that mounts later and lets go of the previous one', () => {
        const first = document.createElement('canvas');

        const second = document.createElement('canvas');

        const { result, rerender } = renderHook(({ canvas }) => useWebglContext(canvas), {
            initialProps: { canvas: null as HTMLCanvasElement | null },
        });

        rerender({ canvas: first });
        rerender({ canvas: second });

        expect(lose(first).defaultPrevented).toBe(false);
        expect(result.current.lost).toBe(false);

        lose(second);
        expect(result.current.lost).toBe(true);
    });

    it('does not hold a new canvas by the loss of the previous one', () => {
        const first = document.createElement('canvas');

        const { result, rerender } = renderHook(({ canvas }) => useWebglContext(canvas), {
            initialProps: { canvas: first as HTMLCanvasElement | null },
        });

        lose(first);
        expect(result.current.lost).toBe(true);

        rerender({ canvas: null });
        expect(result.current.lost).toBe(false);

        rerender({ canvas: document.createElement('canvas') });
        expect(result.current.lost).toBe(false);
    });
});
