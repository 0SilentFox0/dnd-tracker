// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DICE_PREVIEW_DEBOUNCE_MS, useDicePreview } from '../useDicePreview';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import type { DiceThrowSpec } from '@/lib/utils/battle/fx/dice/from-action';

describe('useDicePreview', () => {
    it('throws on mount and debounces re-throws after draft changes', () => {
        vi.useFakeTimers();

        const play = vi.fn(async (_spec: DiceThrowSpec) => undefined);

        const stage = { current: { play, preload: vi.fn() } };

        const { rerender } = renderHook(
            ({ ink }) => useDicePreview(stage, { ...CLASSIC_DICE_STYLE, ink }),
            { initialProps: { ink: '#ffffff' } }
        );

        act(() => void vi.advanceTimersByTime(1));
        expect(play).toHaveBeenCalledTimes(1);

        for (const ink of ['#111111', '#222222', '#333333']) {
            rerender({ ink });
            act(() => void vi.advanceTimersByTime(100));
        }

        expect(play).toHaveBeenCalledTimes(1);

        act(() => void vi.advanceTimersByTime(DICE_PREVIEW_DEBOUNCE_MS));
        expect(play).toHaveBeenCalledTimes(2);
        expect(play.mock.calls[1][0].groups[0]).toHaveLength(6);
    });
});
