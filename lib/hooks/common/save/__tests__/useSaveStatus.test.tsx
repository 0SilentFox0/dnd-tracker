// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePendingSaveStatus, useSaveStatus } from '../useSaveStatus';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useSaveStatus', () => {
    it('goes saving → saved → idle after the flash', async () => {
        const { result } = renderHook(() => useSaveStatus(2000));

        let resolve!: () => void;

        let done!: Promise<boolean>;

        act(() => {
            done = result.current.track(
                () => new Promise<void>((r) => (resolve = r))
            );
        });
        expect(result.current.status).toBe('saving');

        await act(async () => {
            resolve();
            await done;
        });
        expect(result.current.status).toBe('saved');

        act(() => vi.advanceTimersByTime(2000));
        expect(result.current.status).toBe('idle');
    });

    it('goes back to idle when the user called the save off', async () => {
        const { result } = renderHook(() => useSaveStatus());

        let ok: boolean | undefined;

        await act(async () => {
            ok = await result.current.track(async () => null);
        });

        expect(ok).toBe(false);
        expect(result.current.status).toBe('idle');
    });

    it('reports error and returns false when the save rejects', async () => {
        const { result } = renderHook(() => useSaveStatus());

        let ok: boolean | undefined;

        await act(async () => {
            ok = await result.current.track(async () => {
                throw new Error('x');
            });
        });

        expect(ok).toBe(false);
        expect(result.current.status).toBe('error');
    });
});

describe('usePendingSaveStatus', () => {
    it('flashes saved after a successful pending run, then idles', () => {
        const { result, rerender } = renderHook(
            (p: { isPending: boolean; failed: boolean }) =>
                usePendingSaveStatus(p, 2000),
            { initialProps: { isPending: false, failed: false } }
        );

        expect(result.current).toBe('idle');
        rerender({ isPending: true, failed: false });
        expect(result.current).toBe('saving');
        rerender({ isPending: false, failed: false });
        expect(result.current).toBe('saved');
        act(() => void vi.advanceTimersByTime(2000));
        expect(result.current).toBe('idle');
    });

    it('reports error instead of saved when the run failed', () => {
        const { result, rerender } = renderHook(
            (p: { isPending: boolean; failed: boolean }) =>
                usePendingSaveStatus(p),
            { initialProps: { isPending: true, failed: false } }
        );

        rerender({ isPending: false, failed: true });
        expect(result.current).toBe('error');
    });
});

describe('useSaveStatus track with false result', () => {
    it('treats a resolved false as an error', async () => {
        const { result } = renderHook(() => useSaveStatus());

        await act(async () => {
            await result.current.track(async () => false);
        });
        expect(result.current.status).toBe('error');
    });
});
