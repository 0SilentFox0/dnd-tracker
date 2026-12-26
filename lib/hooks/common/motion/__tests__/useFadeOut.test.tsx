// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFadeOut } from '../useFadeOut';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useFadeOut', () => {
    it('marks leaving immediately and runs the callback after the delay', () => {
        const { result } = renderHook(() => useFadeOut(250));

        const then = vi.fn();

        act(() => result.current.fade(then));
        expect(result.current.leaving).toBe(true);
        expect(then).not.toHaveBeenCalled();
        act(() => void vi.advanceTimersByTime(250));
        expect(then).toHaveBeenCalledTimes(1);
    });

    it('restore clears the leaving flag', () => {
        const { result } = renderHook(() => useFadeOut());

        act(() => result.current.fade(() => {}));
        act(() => result.current.restore());
        expect(result.current.leaving).toBe(false);
    });
});
