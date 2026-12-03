// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapLightTool } from '../useMapLightTool';

const run = (isDM: boolean, current?: 'dim' | 'darkness') => {
    const mutate = vi.fn();

    const { result } = renderHook(() =>
        useMapLightTool({
            isDM,
            current,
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
});
