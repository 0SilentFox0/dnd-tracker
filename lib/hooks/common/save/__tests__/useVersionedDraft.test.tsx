// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useVersionedDraft } from '../useVersionedDraft';

import { ApiError } from '@/lib/api/client';

vi.mock('@/lib/hooks/common/confirm/useUnsavedChangesGuard', () => ({
    useUnsavedChangesGuard: vi.fn(),
}));

type V = { a: string; b: string };

type R = { values: V; version: number };

const MS = 500;

const text = { notSaved: 'not saved', reloadFailed: 'reload failed' };

const res = (version: number, over: Partial<V> = {}): R => ({
    values: { a: 'a', b: 'b', ...over },
    version,
});

const setup = (
    over: {
        write?: (patch: { expectedVersion: number }) => Promise<R>;
        read?: () => Promise<R>;
        readOnly?: boolean;
    } = {}
) => {
    const write =
        over.write ??
        vi.fn(async (p: { expectedVersion: number }) =>
            res(p.expectedVersion + 1)
        );

    const read = over.read ?? vi.fn(async () => res(9, { a: 'fresh' }));

    const onSaved = vi.fn();

    const onReloaded = vi.fn();

    const hook = renderHook(() =>
        useVersionedDraft<V, R>({
            initial: {
                values: res(1).values,
                version: 1,
                readOnly: over.readOnly ?? false,
            },
            io: {
                write,
                read,
                valuesOf: (r) => r.values,
                versionOf: (r) => r.version,
                onSaved,
                onReloaded,
            },
            autosaveMs: MS,
            text,
        })
    );

    return { ...hook, write, read, onSaved, onReloaded };
};

describe('useVersionedDraft', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('goes dirty then writes once with expectedVersion after the window', async () => {
        const { result, write, onSaved } = setup();

        act(() => result.current.edit({ a: 'x' }));

        expect(result.current.status.state).toBe('dirty');
        expect(write).not.toHaveBeenCalled();

        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(write).toHaveBeenCalledOnce();
        expect(write).toHaveBeenCalledWith({ expectedVersion: 1, a: 'x' });
        expect(onSaved).toHaveBeenCalledOnce();
        expect(result.current.status.state).toBe('saved');
    });

    it('merges two edits in a window into one patch', async () => {
        const { result, write } = setup();

        act(() => result.current.edit({ a: 'x' }));
        act(() => result.current.edit({ b: 'y' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(write).toHaveBeenCalledOnce();
        expect(write).toHaveBeenCalledWith({
            expectedVersion: 1,
            a: 'x',
            b: 'y',
        });
    });

    it('enters conflict on 409, keeps edits and stops autosaving', async () => {
        const write = vi.fn().mockRejectedValue(new ApiError('c', 409, '/x'));

        const { result } = setup({ write });

        act(() => result.current.edit({ a: 'x' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(result.current.status.state).toBe('conflict');
        expect(result.current.values.a).toBe('x');

        act(() => result.current.edit({ b: 'y' }));
        await act(() => vi.advanceTimersByTimeAsync(MS * 2));

        expect(write).toHaveBeenCalledOnce();
    });

    it('reload resets to the fresh response', async () => {
        const write = vi.fn().mockRejectedValue(new ApiError('c', 409, '/x'));

        const { result, onReloaded } = setup({ write });

        act(() => result.current.edit({ a: 'x' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));
        await act(() => result.current.actions.reload());

        expect(onReloaded).toHaveBeenCalledOnce();
        expect(result.current.status.state).toBe('saved');
        expect(result.current.values.a).toBe('fresh');
    });

    it('shows the server message on 400 and the fallback otherwise', async () => {
        const write = vi
            .fn()
            .mockRejectedValueOnce(new ApiError('bad input', 400, '/x'))
            .mockRejectedValueOnce(new Error('boom'));

        const { result } = setup({ write });

        act(() => result.current.edit({ a: 'x' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(result.current.status).toMatchObject({
            state: 'error',
            error: 'bad input',
        });

        await act(() => result.current.actions.flush());

        expect(result.current.status.error).toBe('not saved');
    });

    it('a failed patch is sent again together with the newer one', async () => {
        const write = vi
            .fn()
            .mockRejectedValueOnce(new ApiError('x', 500, '/x'))
            .mockResolvedValueOnce(res(2));

        const { result } = setup({ write });

        act(() => result.current.edit({ a: 'x' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));
        act(() => result.current.edit({ b: 'y' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(write).toHaveBeenLastCalledWith({
            expectedVersion: 1,
            a: 'x',
            b: 'y',
        });
        expect(result.current.status.state).toBe('saved');
    });

    it('ignores edits when read-only', async () => {
        const { result, write } = setup({ readOnly: true });

        act(() => result.current.edit({ a: 'x' }));
        await act(() => vi.advanceTimersByTimeAsync(MS));

        expect(write).not.toHaveBeenCalled();
        expect(result.current.values.a).toBe('a');
        expect(result.current.status.state).toBe('saved');
    });
});
