// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useFlashSchedule } from '../use-flash-schedule';

const rand = () => 0;

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('useFlashSchedule', () => {
    it('flashes after 6 s and not before', () => {
        const { result } = renderHook(() => useFlashSchedule(true, rand));

        act(() => vi.advanceTimersByTime(5900));

        expect(result.current).toBe(0);

        act(() => vi.advanceTimersByTime(200));

        expect(result.current).toBe(1);
    });

    it('never flashes when disabled', () => {
        const { result } = renderHook(() => useFlashSchedule(false, rand));

        act(() => vi.advanceTimersByTime(60_000));

        expect(result.current).toBe(0);
    });
});
