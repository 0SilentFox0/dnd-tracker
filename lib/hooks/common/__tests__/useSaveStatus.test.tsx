// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSaveStatus } from '../useSaveStatus';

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
