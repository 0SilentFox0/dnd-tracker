// @vitest-environment happy-dom
import type { PointerEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { usePointerDrag } from '../usePointerDrag';

function ev(x: number, y: number, pointerId = 1, captured = true) {
    const target = {
        hasPointerCapture: vi.fn(() => captured),
        setPointerCapture: vi.fn(),
        releasePointerCapture: vi.fn(),
    };

    return {
        e: {
            pointerId,
            clientX: x,
            clientY: y,
            currentTarget: target,
        } as unknown as PointerEvent<HTMLElement>,
        target,
    };
}

describe('usePointerDrag', () => {
    it('captures on down, reports delta on move and releases on up', () => {
        const onMove = vi.fn();

        const onEnd = vi.fn();

        const { result } = renderHook(() => usePointerDrag({ onMove, onEnd }));

        const down = ev(10, 10);

        act(() => result.current.handlers.onPointerDown(down.e));
        expect(down.target.setPointerCapture).toHaveBeenCalledWith(1);

        act(() => result.current.handlers.onPointerMove(ev(25, 14).e));
        expect(onMove.mock.calls[0][0]).toMatchObject({
            start: { x: 10, y: 10 },
            current: { x: 25, y: 14 },
            delta: { x: 15, y: 4 },
            active: true,
        });

        const up = ev(30, 30);

        act(() => result.current.handlers.onPointerUp(up.e));
        expect(up.target.releasePointerCapture).toHaveBeenCalledWith(1);
        expect(onEnd).toHaveBeenCalledTimes(1);
        expect(onEnd.mock.calls[0][2]).toBe(false);
        expect(result.current.dragging()).toBe(false);
    });

    it('ignores moves without a session and other pointers', () => {
        const onMove = vi.fn();

        const { result } = renderHook(() => usePointerDrag({ onMove }));

        act(() => result.current.handlers.onPointerMove(ev(5, 5).e));
        act(() => result.current.handlers.onPointerDown(ev(0, 0).e));
        act(() => result.current.handlers.onPointerMove(ev(5, 5, 2).e));
        expect(onMove).not.toHaveBeenCalled();
    });

    it('declines the gesture when onStart returns false', () => {
        const onMove = vi.fn();

        const { result } = renderHook(() =>
            usePointerDrag({ onStart: () => false, onMove })
        );

        const down = ev(0, 0);

        act(() => result.current.handlers.onPointerDown(down.e));
        act(() => result.current.handlers.onPointerMove(ev(9, 9).e));
        expect(down.target.setPointerCapture).not.toHaveBeenCalled();
        expect(onMove).not.toHaveBeenCalled();
    });

    it('activates only after the threshold and does not activate on up', () => {
        const onEnd = vi.fn();

        const onMove = vi.fn();

        const { result } = renderHook(() =>
            usePointerDrag({ threshold: 5, onMove, onEnd })
        );

        act(() => result.current.handlers.onPointerDown(ev(0, 0).e));
        act(() => result.current.handlers.onPointerMove(ev(3, 0).e));
        expect(onMove.mock.calls[0][0].active).toBe(false);

        act(() => result.current.handlers.onPointerUp(ev(50, 0).e));
        expect(onEnd.mock.calls[0][0].active).toBe(false);
    });

    it('flags cancel and stops after cancel()', () => {
        const onEnd = vi.fn();

        const onMove = vi.fn();

        const { result } = renderHook(() => usePointerDrag({ onMove, onEnd }));

        act(() => result.current.handlers.onPointerDown(ev(0, 0).e));
        act(() => result.current.handlers.onPointerCancel(ev(1, 1).e));
        expect(onEnd.mock.calls[0][2]).toBe(true);

        act(() => result.current.handlers.onPointerDown(ev(0, 0).e));
        act(() => result.current.cancel());
        act(() => result.current.handlers.onPointerMove(ev(4, 4).e));
        expect(onMove).not.toHaveBeenCalled();
        expect(onEnd).toHaveBeenCalledTimes(1);
    });
    it('ignores a second pointer while a session is active', () => {
        const onMove = vi.fn();

        const onEnd = vi.fn();

        const { result } = renderHook(() => usePointerDrag({ onMove, onEnd }));

        act(() => result.current.handlers.onPointerDown(ev(10, 10, 1).e));
        act(() => result.current.handlers.onPointerDown(ev(50, 50, 2).e));
        act(() => result.current.handlers.onPointerMove(ev(60, 60, 2).e));
        expect(onMove).not.toHaveBeenCalled();

        act(() => result.current.handlers.onPointerMove(ev(20, 10, 1).e));
        expect(onMove.mock.calls[0][0]).toMatchObject({
            pointerId: 1,
            start: { x: 10, y: 10 },
        });
    });

    it('a stale session without capture does not block a new pointer', () => {
        const onMove = vi.fn();

        const { result } = renderHook(() => usePointerDrag({ onMove }));

        act(() => result.current.handlers.onPointerDown(ev(10, 10, 1, false).e));
        act(() => result.current.handlers.onPointerDown(ev(50, 50, 2).e));
        act(() => result.current.handlers.onPointerMove(ev(60, 60, 2).e));
        expect(onMove.mock.calls[0][0]).toMatchObject({
            pointerId: 2,
            start: { x: 50, y: 50 },
        });
    });
});
