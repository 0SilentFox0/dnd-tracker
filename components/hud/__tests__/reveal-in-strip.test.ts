// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { revealInStrip } from '../reveal-in-strip';

/** the test DOM has no layout, so the boxes are given */
const box = (sizes: Record<string, unknown>) =>
    Object.defineProperties(
        document.createElement('div'),
        Object.fromEntries(
            Object.entries(sizes).map(([key, value]) => [key, { value }])
        )
    );

const strip = ({ at = 0, content = 600 } = {}) => {
    const el = box({ offsetLeft: 10, clientWidth: 200, scrollWidth: content });

    el.scrollLeft = at;

    return el;
};

const item = (offsetLeft: number, over: Record<string, unknown> = {}) =>
    box({ offsetLeft, offsetWidth: 100, ...over });

describe('revealInStrip', () => {
    it.each([
        ['past the right edge', 0, 410, 324],
        ['past the left edge', 324, 110, 76],
        ['in view', 0, 60, 0],
    ])('an item %s', (_, at, left, expected) => {
        const el = strip({ at });

        revealInStrip(el, item(left));

        expect(el.scrollLeft).toBe(expected);
    });

    it('counts from the strip itself when it is the offset parent', () => {
        const el = strip();

        revealInStrip(el, item(400, { offsetParent: el }));

        expect(el.scrollLeft).toBe(324);
    });

    it('puts the item in the middle on request', () => {
        const el = strip();

        revealInStrip(el, item(410), { align: 'center' });

        expect(el.scrollLeft).toBe(350);
    });

    it('leaves a strip that fits alone', () => {
        const el = strip({ content: 200 });

        revealInStrip(el, item(410), { align: 'center' });

        expect(el.scrollLeft).toBe(0);
    });
});
