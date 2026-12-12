// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapLightTool } from '../useMapLightTool';

const run = (
    isDM: boolean,
    current?: 'dim' | 'darkness',
    gridOpacity?: number
) => {
    const mutate = vi.fn();

    const { result } = renderHook(() =>
        useMapLightTool({
            isDM,
            current,
            gridOpacity,
            mutation: { mutate, isPending: false },
        })
    );

    return { tool: result.current, mutate };
};

describe('useMapLightTool', () => {
    it('is null for players', () => {
        expect(run(false).tool).toBeNull();
    });

    it('treats a missing level as bright', () => {
        expect(run(true).tool?.current).toBe('bright');
    });

    it('sends the level, null for bright, and skips no-ops', () => {
        const { tool, mutate } = run(true, 'dim');

        tool?.choose('dim');
        expect(mutate).not.toHaveBeenCalled();
        tool?.choose('bright');
        expect(mutate).toHaveBeenLastCalledWith({ ambientLight: null });
        tool?.choose('darkness');
        expect(mutate).toHaveBeenLastCalledWith({ ambientLight: 'darkness' });
    });

    it('sends grid opacity only when it changes', () => {
        const { tool, mutate } = run(true, undefined, 0.3);

        tool?.setGridOpacity(0.3);
        expect(mutate).not.toHaveBeenCalled();
        tool?.setGridOpacity(0.5);
        expect(mutate).toHaveBeenCalledWith({ opacity: 0.5 });
    });

    it('toggles its palette, and choosing a level keeps it open', () => {
        const mutate = vi.fn();

        const { result } = renderHook(() =>
            useMapLightTool({
                isDM: true,
                current: 'dim',
                mutation: { mutate, isPending: false },
            })
        );

        expect(result.current?.active).toBe(false);

        act(() => result.current?.toggle());
        expect(result.current?.active).toBe(true);

        act(() => result.current?.choose('darkness'));
        expect(result.current?.active).toBe(true);

        act(() => result.current?.close());
        expect(result.current?.active).toBe(false);
    });
});
