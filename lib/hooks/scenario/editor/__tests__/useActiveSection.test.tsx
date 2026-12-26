// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useActiveSection } from '@/lib/hooks/scenario/editor/useActiveSection';
import { pickActiveSection } from '@/lib/utils/scenario/sections/active-section';
import { releaseSectionPin } from '@/lib/utils/scenario/sections/section-pin';
import { scrollToSection } from '@/lib/utils/scenario/sections/section-scroll';

describe('pickActiveSection', () => {
    it('останній розділ, що пройшов лінію під шапкою', () => {
        expect(
            pickActiveSection(
                [
                    { id: 'a', top: -400 },
                    { id: 'b', top: 100 },
                    { id: 'c', top: 900 },
                ],
                150
            )
        ).toBe('b');
    });

    it('на початку сторінки — перший', () => {
        expect(
            pickActiveSection(
                [
                    { id: 'a', top: 300 },
                    { id: 'b', top: 900 },
                ],
                150
            )
        ).toBe('a');
    });

    it('порожньо — null', () => {
        expect(pickActiveSection([], 150)).toBeNull();
    });
});

describe('useActiveSection after a jump', () => {
    afterEach(() => {
        cleanup();
        releaseSectionPin();
        document.body.innerHTML = '';
        Reflect.deleteProperty(document.documentElement, 'scrollHeight');
        vi.useRealTimers();
    });

    it('keeps a short section that cannot reach the line until the user scrolls', () => {
        vi.useFakeTimers();

        // the last two sections stay below the activation line
        for (const [id, top] of [['a', -500], ['b', 400], ['c', 600]] as const) {
            const el = document.createElement('section');

            el.id = `sec-${id}`;
            el.getBoundingClientRect = () => ({ top }) as DOMRect;
            document.body.append(el);
        }

        Object.defineProperty(document.documentElement, 'scrollHeight', {
            value: 5000,
            configurable: true,
        });

        const { result } = renderHook(() => useActiveSection(['a', 'b', 'c']));

        expect(result.current).toBe('a');

        act(() => scrollToSection('b'));
        act(() => void vi.advanceTimersByTime(500));
        expect(result.current).toBe('b');

        Object.defineProperty(window, 'scrollY', {
            value: 40,
            configurable: true,
        });
        act(() => {
            window.dispatchEvent(new Event('scroll'));
            vi.advanceTimersByTime(50);
        });
        expect(result.current).toBe('a');
        Object.defineProperty(window, 'scrollY', {
            value: 0,
            configurable: true,
        });
    });
});
