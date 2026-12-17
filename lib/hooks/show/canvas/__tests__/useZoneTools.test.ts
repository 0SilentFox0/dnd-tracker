// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useZoneTools } from '../useZoneTools';

import * as common from '@/lib/hooks/common';

afterEach(() => vi.restoreAllMocks());

describe('useZoneTools', () => {
    it('clears draft and picker on a slide change', () => {
        const h = renderHook((id: string) => useZoneTools(id), {
            initialProps: 'a',
        });

        act(() => {
            h.result.current.setDraft({
                kind: 'poly',
                pts: [0.1, 0.1],
                cursor: null,
            });
            h.result.current.openPicker({ at: [0.5, 0.5] });
        });

        expect(h.result.current.draft).not.toBeNull();
        expect(h.result.current.picker).not.toBeNull();

        h.rerender('b');

        expect(h.result.current.draft).toBeNull();
        expect(h.result.current.picker).toBeNull();
    });

    it('toggles animation, off by default', () => {
        const h = renderHook(() => useZoneTools('a'));

        expect(h.result.current.animate).toBe(false);

        act(() => h.result.current.toggleAnimate());

        expect(h.result.current.animate).toBe(true);
    });

    it('toggleAnimate is a no-op under reduced motion', () => {
        vi.spyOn(common, 'useReducedMotion').mockReturnValue(true);

        const h = renderHook(() => useZoneTools('a'));

        act(() => h.result.current.toggleAnimate());

        expect(h.result.current.animate).toBe(false);
        expect(h.result.current.canAnimate).toBe(false);
    });
});
