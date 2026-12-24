// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useMapFocus } from '../useMapFocus';

afterEach(cleanup);

const at = { x: 0.2, y: 0.3 };

describe('useMapFocus', () => {
    it('a chosen place belongs to the view it was chosen on', () => {
        const { result, rerender } = renderHook(
            ({ view }) => useMapFocus(view),
            { initialProps: { view: 'world' } }
        );

        act(() => result.current.focusPoint(at));
        expect(result.current.focus?.point).toEqual(at);

        rerender({ view: 'town' });
        expect(result.current.focus).toBeUndefined();

        rerender({ view: 'world' });
        expect(result.current.focus).toBeUndefined();
    });

    it('the same place chosen again is a new focus', () => {
        const { result } = renderHook(() => useMapFocus('world'));

        act(() => result.current.focusPoint(at));

        const first = result.current.focus;

        act(() => result.current.focusPoint(at));
        expect(result.current.focus).not.toBe(first);
        expect(result.current.focus?.seq).toBe(2);
    });
});
