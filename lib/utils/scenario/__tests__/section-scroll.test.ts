// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import { currentSectionId } from '../section-scroll';

const { innerHeight } = window;

afterEach(() => {
    document.body.innerHTML = '';
    Object.defineProperty(window, 'innerHeight', {
        value: innerHeight,
        configurable: true,
        writable: true,
    });
    Reflect.deleteProperty(document.documentElement, 'scrollHeight');
});

const mount = (tops: Record<string, number>, margin = 154) => {
    for (const [id, top] of Object.entries(tops)) {
        const el = document.createElement('section');

        el.id = `sec-${id}`;
        el.style.scrollMarginTop = `${margin}px`;
        el.getBoundingClientRect = () => ({ top }) as DOMRect;
        document.body.append(el);
    }
};

describe('currentSectionId', () => {
    it('counts a section parked at its scroll offset (plus drift) as current', () => {
        mount({ a: -600, b: 188, c: 900 });
        expect(currentSectionId(['a', 'b', 'c'])).toBe('b');
    });

    it('adds the root scroll-padding to the activation line', () => {
        document.documentElement.style.scrollPaddingTop = '72px';
        mount({ a: -600, b: 188, c: 900 }, 116);
        expect(currentSectionId(['a', 'b', 'c'])).toBe('b');
        document.documentElement.style.scrollPaddingTop = '';
        expect(currentSectionId(['a', 'b', 'c'])).toBe('a');
    });

    it('stays on the first section on a fresh page', () => {
        mount({ a: 300, b: 1200 });
        expect(currentSectionId(['a', 'b'])).toBe('a');
    });

    it('is null without sections in the DOM', () => {
        expect(currentSectionId(['x'])).toBeNull();
    });

    it('returns the last section when scrolled to the bottom', () => {
        mount({ a: -900, b: -400, c: 700 });

        const define = (o: object, k: string, value: number) =>
            Object.defineProperty(o, k, { value, configurable: true });

        define(window, 'scrollY', 1000);
        define(window, 'innerHeight', 800);
        define(document.documentElement, 'scrollHeight', 1800);
        expect(currentSectionId(['a', 'b', 'c'])).toBe('c');
        define(window, 'scrollY', 0);
    });
});
