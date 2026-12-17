// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useIdle } from '../useIdle';

beforeEach(() => vi.useFakeTimers());

afterEach(() => vi.useRealTimers());

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useIdle', () => {
    it('becomes true after the timeout without activity', () => {
        const { result } = renderHook(() => useIdle(3000));

        expect(result.current).toBe(false);

        advance(2999);

        expect(result.current).toBe(false);

        advance(1);

        expect(result.current).toBe(true);
    });

    it.each(['pointermove', 'pointerdown', 'keydown', 'touchstart'])(
        '%s resets to active and restarts the timer',
        (type) => {
            const { result } = renderHook(() => useIdle(1000));

            advance(1000);

            expect(result.current).toBe(true);

            act(() => void window.dispatchEvent(new Event(type)));

            expect(result.current).toBe(false);

            advance(999);

            expect(result.current).toBe(false);

            advance(1);

            expect(result.current).toBe(true);
        }
    );

    it('activity before the timeout postpones idling', () => {
        const { result } = renderHook(() => useIdle(1000));

        advance(800);
        act(() => void window.dispatchEvent(new Event('pointermove')));
        advance(800);

        expect(result.current).toBe(false);
    });

    it('is always false and adds no listeners when disabled', () => {
        const add = vi.spyOn(window, 'addEventListener');

        const { result } = renderHook(() => useIdle(1000, false));

        advance(5000);

        expect(result.current).toBe(false);
        expect(add).not.toHaveBeenCalledWith(
            'pointermove',
            expect.anything(),
            expect.anything()
        );
    });

    it('removes listeners on unmount', () => {
        const remove = vi.spyOn(window, 'removeEventListener');

        renderHook(() => useIdle(1000)).unmount();

        expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function));
    });

    it('focusin counts as activity', () => {
        const { result } = renderHook(() => useIdle(1000));

        advance(800);
        act(() => void window.dispatchEvent(new Event('focusin')));
        advance(800);

        expect(result.current).toBe(false);
    });

    it('is not stale-idle after being re-enabled', () => {
        const { result, rerender } = renderHook(
            ({ on }) => useIdle(1000, on),
            { initialProps: { on: true } }
        );

        advance(1000);

        expect(result.current).toBe(true);

        rerender({ on: false });
        rerender({ on: true });

        expect(result.current).toBe(false);
    });
});
