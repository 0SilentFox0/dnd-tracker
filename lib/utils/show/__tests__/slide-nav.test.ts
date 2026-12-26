import { describe, expect, it } from 'vitest';

import { firstVisibleIndex, nextVisibleSlide, stepIndex } from '../slide-nav';

import type { Slide } from '@/types/media/show';

const s = (id: string, hidden?: true): Slide => ({ id, hidden });

describe('slide-nav', () => {
    const slides = [s('a'), s('b', true), s('c', true), s('d'), s('e', true)];

    it('skips hidden slides in both directions', () => {
        expect(stepIndex(slides, 0, 1)).toBe(3);
        expect(stepIndex(slides, 3, -1)).toBe(0);
    });

    it('stays when nothing visible lies in that direction', () => {
        expect(stepIndex(slides, 3, 1)).toBe(3);
        expect(stepIndex(slides, 0, -1)).toBe(0);
    });

    it('firstVisibleIndex', () => {
        expect(firstVisibleIndex([s('a', true), s('b')])).toBe(1);
        expect(firstVisibleIndex([s('a', true), s('b', true)])).toBe(0);
        expect(firstVisibleIndex([])).toBe(-1);
    });

    it('nextVisibleSlide', () => {
        expect(nextVisibleSlide(slides, 0)?.id).toBe('d');
        expect(nextVisibleSlide(slides, 3)).toBeNull();
    });
});
