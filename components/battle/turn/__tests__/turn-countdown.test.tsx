// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TurnCountdown } from '@/components/battle/turn/TurnCountdown';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

describe('TurnCountdown', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('re-arms from the new value after elapse and elapses once per run', () => {
        const onElapsed = vi.fn();

        const props = { onElapsed, onStay: vi.fn(), onDisable: vi.fn() };

        const { rerender } = render(<TurnCountdown seconds={2} {...props} />);

        act(() => {
            vi.advanceTimersByTime(3_000);
        });

        expect(onElapsed).toHaveBeenCalledTimes(1);

        rerender(<TurnCountdown seconds={10} {...props} />);

        act(() => {
            vi.advanceTimersByTime(1_000);
        });

        expect(onElapsed).toHaveBeenCalledTimes(1);

        act(() => {
            vi.advanceTimersByTime(10_000);
        });

        expect(onElapsed).toHaveBeenCalledTimes(2);
    });
});
