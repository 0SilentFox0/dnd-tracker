// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DICE_PREVIEW_DEBOUNCE_MS, useDicePreview } from '../useDicePreview';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';

describe('useDicePreview', () => {
    it('applies the style on mount and debounces restyles after draft changes', () => {
        vi.useFakeTimers();

        const setStyle = vi.fn();

        const roll = vi.fn();

        const stage = { current: { setStyle, roll, preload: vi.fn() } };

        const { result, rerender } = renderHook(
            ({ ink }) => useDicePreview(stage, { ...CLASSIC_DICE_STYLE, ink }),
            { initialProps: { ink: '#ffffff' } }
        );

        act(() => void vi.advanceTimersByTime(1));
        expect(setStyle).toHaveBeenCalledTimes(1);

        for (const ink of ['#111111', '#222222', '#333333']) {
            rerender({ ink });
            act(() => void vi.advanceTimersByTime(100));
        }

        expect(setStyle).toHaveBeenCalledTimes(1);

        act(() => void vi.advanceTimersByTime(DICE_PREVIEW_DEBOUNCE_MS));
        expect(setStyle).toHaveBeenCalledTimes(2);
        expect(setStyle.mock.calls[1][0].ink).toBe('#333333');

        result.current.roll();
        expect(roll).toHaveBeenCalledTimes(1);
    });
});
