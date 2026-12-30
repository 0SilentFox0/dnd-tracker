// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { isCutOff, scrollToWhole, useWholeChips } from '../useWholeChips';

afterEach(cleanup);

const view = { scrollLeft: 100, clientWidth: 200 };

const chip = (offsetLeft: number) => ({ offsetLeft, offsetWidth: 40 });

describe('isCutOff', () => {
    it('keeps a chip that is whole inside the box', () => {
        expect(isCutOff(chip(100), view)).toBe(false);
        expect(isCutOff(chip(260), view)).toBe(false);
    });

    it('hides a chip the box cuts on either side', () => {
        expect(isCutOff(chip(80), view)).toBe(true);
        expect(isCutOff(chip(280), view)).toBe(true);
    });
});

describe('scrollToWhole', () => {
    it('moves only as far as the chip needs', () => {
        expect(scrollToWhole(chip(80), view)).toBe(80);
        expect(scrollToWhole(chip(280), view)).toBe(120);
        expect(scrollToWhole(chip(150), view)).toBe(100);
    });
});

const sized = (el: HTMLElement, sizes: Record<string, number>) => {
    for (const [key, value] of Object.entries(sizes))
        Object.defineProperty(el, key, { configurable: true, value });

    return el;
};

describe('useWholeChips', () => {
    it('keeps a cut chip focusable and scrolls it in on focus', () => {
        const track = sized(document.createElement('div'), {
            clientWidth: 100,
        });

        const chips = [0, 90].map((offsetLeft) => {
            const button = sized(document.createElement('button'), {
                offsetLeft,
                offsetWidth: 40,
            });

            track.append(button);

            return button;
        });

        document.body.append(track);

        const view = renderHook(() =>
            useWholeChips({ current: track }, true, 'a,b')
        );

        expect(chips[0].hasAttribute('data-cut')).toBe(false);
        expect(chips[1].hasAttribute('data-cut')).toBe(true);
        expect(chips[1].style.visibility).toBe('');

        chips[1].focus();

        expect(document.activeElement).toBe(chips[1]);
        expect(track.scrollLeft).toBe(30);

        view.unmount();

        expect(chips[1].hasAttribute('data-cut')).toBe(false);
        track.remove();
    });
});
