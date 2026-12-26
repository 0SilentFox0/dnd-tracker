// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    pinnedSection,
    pinSection,
    releaseSectionPin,
} from '../section-pin';

const scrollTo = (y: number) => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
};

beforeEach(() => {
    vi.useFakeTimers();
    scrollTo(0);
});

afterEach(() => {
    releaseSectionPin();
    scrollTo(0);
    vi.useRealTimers();
});

describe('section pin', () => {
    it('survives the programmatic scroll and ends on the next one', () => {
        pinSection('a');

        for (const y of [100, 300, 500]) {
            scrollTo(y);
            vi.advanceTimersByTime(50);
        }

        vi.advanceTimersByTime(200);
        expect(pinnedSection()).toBe('a');

        scrollTo(420);
        expect(pinnedSection()).toBeNull();
    });

    it('holds when the page cannot scroll at all', () => {
        pinSection('a');
        window.dispatchEvent(new Event('wheel'));
        vi.advanceTimersByTime(1000);

        expect(pinnedSection()).toBe('a');
    });

    it('a wheel during the programmatic scroll hands over at once', () => {
        pinSection('a');
        scrollTo(100);
        window.dispatchEvent(new Event('wheel'));
        scrollTo(80);

        expect(pinnedSection()).toBeNull();
    });
});
