// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useBuildingSettings } from '@/lib/hooks/terrain-location';

const key = (k: string, type: 'keydown' | 'keyup' = 'keydown') =>
    act(() => {
        window.dispatchEvent(new KeyboardEvent(type, { key: k }));
    });

describe('useBuildingSettings', () => {
    it('rotates with W and Q', () => {
        const { result } = renderHook(() => useBuildingSettings(true));

        key('w');
        expect(result.current.settings.draft.r).toBeCloseTo(Math.PI / 12);
        key('q');
        key('q');
        expect(result.current.settings.draft.r).toBeCloseTo(-Math.PI / 12);
    });

    it('ignores R, so the river tool keeps it', () => {
        const { result } = renderHook(() => useBuildingSettings(true));

        key('r');
        expect(result.current.settings.draft.r).toBe(0);
    });

    it('rotates with the wheel over the canvas only', () => {
        const { result } = renderHook(() => useBuildingSettings(true));

        const canvas = document.createElement('canvas');

        document.body.append(canvas);
        act(() => {
            canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }));
        });
        expect(result.current.settings.draft.r).toBeCloseTo(Math.PI / 12);
        act(() => {
            document.body.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
        });
        expect(result.current.settings.draft.r).toBeCloseTo(Math.PI / 12);
        canvas.remove();
    });

    it('holding Alt turns snapping off and releasing restores it', () => {
        const { result } = renderHook(() => useBuildingSettings(true));

        key('Alt');
        expect(result.current.settings.snap).toBe(false);
        key('Alt', 'keyup');
        expect(result.current.settings.snap).toBe(true);
    });

    it('does nothing while inactive', () => {
        const { result } = renderHook(() => useBuildingSettings(false));

        key('w');
        expect(result.current.settings.draft.r).toBe(0);
    });
});

describe('useBuildingSettings alt snap', () => {
    it('restores snapping when the window loses focus while Alt is held', () => {
        const { result } = renderHook(() => useBuildingSettings(true));

        key('Alt');
        expect(result.current.settings.snap).toBe(false);

        act(() => {
            window.dispatchEvent(new Event('blur'));
        });

        expect(result.current.settings.snap).toBe(true);
    });
});
