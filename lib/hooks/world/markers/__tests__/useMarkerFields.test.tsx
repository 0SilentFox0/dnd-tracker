// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMarkerFields } from '../useMarkerFields';

import { DEFAULT_ZONE_COLOR } from '@/lib/constants/campaign/world';
import type { WorldMarker } from '@/types/campaign/world';

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => vi.fn(),
}));

const setup = (color: string | null) => {
    const mutateOk = vi.fn().mockResolvedValue(true);

    const marker = { id: 'm1', name: 'Town', color } as WorldMarker;

    const hook = renderHook(() =>
        useMarkerFields({
            marker,
            editor: { marker: { update: { mutateOk }, remove: {} } } as never,
            select: vi.fn(),
        })
    );

    return { hook, mutateOk };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useMarkerFields colour', () => {
    it('keeps a null colour and shows the default in the swatch', () => {
        const { hook } = setup(null);

        expect(hook.result.current.color).toBeNull();
        expect(hook.result.current.colorValue).toBe(DEFAULT_ZONE_COLOR);
    });

    it('resetColor saves color: null', () => {
        const { hook, mutateOk } = setup('#112233');

        act(() => hook.result.current.resetColor());
        act(() => void vi.advanceTimersByTime(500));

        expect(hook.result.current.color).toBeNull();
        expect(mutateOk).toHaveBeenCalledWith({
            id: 'm1',
            data: { color: null },
        });
    });
});

describe('useMarkerFields text after a failed save', () => {
    it.each([
        ['setNote', 'commitNote', { dmNote: 'trap' }],
        ['setDescription', 'commitDescription', { description: 'trap' }],
    ] as const)('%s: the next blur sends it again', async (set, commit, data) => {
        const { hook, mutateOk } = setup(null);

        mutateOk.mockResolvedValueOnce(false);

        act(() => hook.result.current[set]('trap'));
        await act(async () => hook.result.current[commit]());
        await act(async () => hook.result.current[commit]());

        expect(mutateOk).toHaveBeenCalledTimes(2);
        expect(mutateOk).toHaveBeenLastCalledWith({ id: 'm1', data });
    });
});

describe('useMarkerFields text on unmount', () => {
    const mount = () => {
        const mutateOk = vi.fn().mockResolvedValue(true);

        const hook = renderHook(() =>
            useMarkerFields({
                marker: { id: 'm1', name: 'Town' } as WorldMarker,
                editor: {
                    marker: { update: { mutateOk }, remove: {} },
                } as never,
                select: vi.fn(),
                shows: ['note'],
            })
        );

        return { hook, mutateOk };
    };

    it('saves what was typed and never blurred', () => {
        const { hook, mutateOk } = mount();

        act(() => hook.result.current.setNote('secret'));
        hook.unmount();

        expect(mutateOk).toHaveBeenCalledWith({
            id: 'm1',
            data: { dmNote: 'secret' },
        });
    });

    it('saves nothing for an untouched field', () => {
        const { hook, mutateOk } = mount();

        hook.unmount();

        expect(mutateOk).not.toHaveBeenCalled();
    });
});
