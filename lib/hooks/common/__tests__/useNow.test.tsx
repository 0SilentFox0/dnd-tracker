// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNow } from '../useNow';

describe('useNow', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(1000);
    });

    afterEach(() => vi.useRealTimers());

    it('refreshes on each step while active', () => {
        const { result } = renderHook(() => useNow(100));

        expect(result.current).toBe(1000);

        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(result.current).toBe(1300);
    });

    it('does not tick while inactive', () => {
        const { result } = renderHook(() => useNow(100, false));

        act(() => {
            vi.advanceTimersByTime(500);
        });

        expect(result.current).toBe(1000);
    });
});
