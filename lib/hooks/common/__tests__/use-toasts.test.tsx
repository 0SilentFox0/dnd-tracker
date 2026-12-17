// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useToasts } from '../useToasts';

describe('useToasts', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('expires a toast after 6 seconds', () => {
        const { result } = renderHook(() => useToasts());

        act(() => result.current.push({ id: 'a', text: 'A' }));
        expect(result.current.toasts).toHaveLength(1);

        act(() => void vi.advanceTimersByTime(6000));
        expect(result.current.toasts).toHaveLength(0);
    });

    it('dismiss removes the toast and its timer does not fire later', () => {
        const { result } = renderHook(() => useToasts());

        act(() => result.current.push({ id: 'a', text: 'A' }));
        act(() => result.current.dismiss('a'));
        expect(result.current.toasts).toHaveLength(0);

        act(() => result.current.push({ id: 'b', text: 'B' }));
        act(() => void vi.advanceTimersByTime(5000));
        expect(result.current.toasts).toHaveLength(1);
    });

    it('does not duplicate a toast with the same id', () => {
        const { result } = renderHook(() => useToasts());

        act(() => {
            result.current.push({ id: 'a', text: 'A' });
            result.current.push({ id: 'a', text: 'A' });
        });
        expect(result.current.toasts).toHaveLength(1);
    });

    it('shows toasts one after another, each with its own duration', () => {
        const { result } = renderHook(() => useToasts());

        act(() =>
            ['a', 'b'].forEach((id) => result.current.push({ id, text: id }))
        );

        expect(result.current.toasts.map((t) => t.id)).toEqual(['a']);

        act(() => void vi.advanceTimersByTime(6000));
        expect(result.current.toasts.map((t) => t.id)).toEqual(['b']);

        act(() => void vi.advanceTimersByTime(5999));
        expect(result.current.toasts).toHaveLength(1);

        act(() => void vi.advanceTimersByTime(1));
        expect(result.current.toasts).toHaveLength(0);
    });

    it('two hosts firing at once queue: the second shows only after the first goes away', () => {
        const first = renderHook(() => useToasts());

        const second = renderHook(() => useToasts());

        act(() => {
            first.result.current.push({ id: 'a', text: 'A' });
            second.result.current.push({ id: 'b', text: 'B' });
        });

        expect(first.result.current.toasts).toHaveLength(1);
        expect(second.result.current.toasts).toHaveLength(0);

        act(() => first.result.current.dismiss('a'));

        expect(first.result.current.toasts).toHaveLength(0);
        expect(second.result.current.toasts.map((t) => t.id)).toEqual(['b']);
    });

    it('an unmounted host leaves the queue', () => {
        const first = renderHook(() => useToasts());

        const second = renderHook(() => useToasts());

        act(() => {
            first.result.current.push({ id: 'a', text: 'A' });
            second.result.current.push({ id: 'b', text: 'B' });
        });

        first.unmount();

        expect(second.result.current.toasts).toHaveLength(1);
    });
});
