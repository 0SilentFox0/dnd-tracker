// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useCanvasTools } from '../useCanvasTools';

describe('useCanvasTools', () => {
    it('starts on select with gold medium ink', () => {
        const { result } = renderHook(() => useCanvasTools('s1'));

        expect(result.current.tool).toBe('select');
        expect(result.current.style).toEqual({ color: 'gold', width: 'm' });
    });

    it('setStyle merges partial changes', () => {
        const { result } = renderHook(() => useCanvasTools('s1'));

        act(() => result.current.setStyle({ color: 'azure' }));

        expect(result.current.style).toEqual({ color: 'azure', width: 'm' });
    });

    it('selection resets when the slide changes', () => {
        const { result, rerender } = renderHook(
            ({ id }) => useCanvasTools(id),
            { initialProps: { id: 's1' } }
        );

        act(() => result.current.select({ layerId: 'l1', shapeId: 'a' }));
        expect(result.current.selection).toEqual({
            layerId: 'l1',
            shapeId: 'a',
        });

        rerender({ id: 's2' });

        expect(result.current.selection).toBeNull();
    });
});
