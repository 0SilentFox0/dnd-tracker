// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PRESENCE_MS, usePresence } from '../usePresence';

describe('usePresence', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('stays present for the exit duration after closing', () => {
        const { result, rerender } = renderHook(
            ({ open }) => usePresence(open),
            { initialProps: { open: true } }
        );

        expect(result.current).toEqual({ present: true, state: 'open' });

        rerender({ open: false });
        expect(result.current).toEqual({ present: true, state: 'closed' });

        act(() => {
            vi.advanceTimersByTime(PRESENCE_MS);
        });
        expect(result.current).toEqual({ present: false, state: 'closed' });
    });

    it('is absent while closed from the start and mounts on open', () => {
        const { result, rerender } = renderHook(
            ({ open }) => usePresence(open),
            { initialProps: { open: false } }
        );

        expect(result.current.present).toBe(false);

        rerender({ open: true });
        expect(result.current).toEqual({ present: true, state: 'open' });
    });
});
