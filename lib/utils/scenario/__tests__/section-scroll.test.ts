// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';

import { currentSectionId } from '../section-scroll';

afterEach(() => {
    document.body.innerHTML = '';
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

    it('stays on the first section on a fresh page', () => {
        mount({ a: 300, b: 1200 });
        expect(currentSectionId(['a', 'b'])).toBe('a');
    });

    it('is null without sections in the DOM', () => {
        expect(currentSectionId(['x'])).toBeNull();
    });
});
