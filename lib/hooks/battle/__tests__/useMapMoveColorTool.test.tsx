// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapMoveColorTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMoveColorTool';

const setup = (isDM: boolean, current: string | null = null) => {
    const mutate = vi.fn();

    const hook = renderHook(() =>
        useMapMoveColorTool({
            isDM,
            current,
            mutation: { mutate, isPending: false },
        })
    );

    return { mutate, ...hook };
};

describe('useMapMoveColorTool', () => {
    it('is null for players', () => {
        expect(setup(false).result.current).toBeNull();
    });

    it('sends a changed colour and resets with null', () => {
        const { mutate, result } = setup(true, '#ff5d5d');

        act(() => result.current?.choose('#38d6e8'));
        expect(mutate).toHaveBeenCalledWith({ moveColor: '#38d6e8' });

        act(() => result.current?.choose(null));
        expect(mutate).toHaveBeenLastCalledWith({ moveColor: null });
    });

    it('does not resend the current colour', () => {
        const { mutate, result } = setup(true, '#ff5d5d');

        act(() => result.current?.choose('#ff5d5d'));
        expect(mutate).not.toHaveBeenCalled();
    });
});
