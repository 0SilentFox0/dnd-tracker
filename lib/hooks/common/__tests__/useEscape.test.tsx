// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useEscape } from '../useEscape';

const press = (target: EventTarget, key = 'Escape') => {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
    });

    target.dispatchEvent(event);

    return event;
};

describe('useEscape', () => {
    it('fires on Escape only while active and prevents default', () => {
        const fn = vi.fn();

        const { rerender, unmount } = renderHook(
            ({ active }) => useEscape(active, fn),
            { initialProps: { active: true } }
        );

        expect(press(document.body, 'a').defaultPrevented).toBe(false);
        expect(press(document.body).defaultPrevented).toBe(true);
        expect(fn).toHaveBeenCalledTimes(1);

        rerender({ active: false });
        press(document.body);
        expect(fn).toHaveBeenCalledTimes(1);

        unmount();
    });

    it('skips handled presses by default and honours skipHandled: false', () => {
        const skipping = vi.fn();

        const calling = vi.fn();

        const a = renderHook(() => useEscape(true, skipping));

        const b = renderHook(() =>
            useEscape(true, calling, { skipHandled: false })
        );

        document.addEventListener('keydown', (e) => e.preventDefault(), {
            once: true,
            capture: true,
        });
        press(document.body);

        expect(skipping).not.toHaveBeenCalled();
        expect(calling).toHaveBeenCalledTimes(1);

        a.unmount();
        b.unmount();
    });

    it('can leave default alone and listen on window', () => {
        const fn = vi.fn();

        const { unmount } = renderHook(() =>
            useEscape(true, fn, { target: 'window', preventDefault: false })
        );

        expect(press(window).defaultPrevented).toBe(false);
        expect(fn).toHaveBeenCalledTimes(1);

        unmount();
    });

    it('keeps the boolean capture form and passes the event', () => {
        const fn = vi.fn();

        const { unmount } = renderHook(() => useEscape(true, fn, true));

        const event = press(document.body);

        expect(fn).toHaveBeenCalledWith(event);

        unmount();
    });
});
