// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useWorldControlsLayout } from '../useWorldControlsLayout';

describe('useWorldControlsLayout', () => {
    it('follows the default until a corner is set, then remembers it', () => {
        const { result } = renderHook(() =>
            useWorldControlsLayout(false, false)
        );

        expect(result.current.tools.open).toBe(false);
        expect(result.current.view.open).toBe(false);

        act(() => result.current.view.set(true));

        expect(result.current.view.open).toBe(true);
        expect(result.current.tools.open).toBe(false);
    });

    it('closes the other corner when opening one on narrow screens', () => {
        const { result } = renderHook(() => useWorldControlsLayout(true, true));

        act(() => result.current.view.set(true));
        act(() => result.current.tools.set(true));

        expect(result.current.tools.open).toBe(true);
        expect(result.current.view.open).toBe(false);
    });
});
