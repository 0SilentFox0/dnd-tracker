import { describe, expect, it } from 'vitest';

import { fitLabelSize, slotColumnCount } from '../fit-label';

const opts = { maxPx: 12, minPx: 7, boxPx: 106 };

describe('fitLabelSize', () => {
    it('keeps short names at max size', () => {
        expect(fitLabelSize('Shield', opts)).toBe(12);
    });

    it('shrinks long names and never goes below min', () => {
        const long = fitLabelSize("Mordenkainen's Faithful Hound", opts);

        const ua = fitLabelSize('Найкращий друг Морденкайнена', opts);

        expect(long).toBeLessThan(12);
        expect(long).toBeGreaterThanOrEqual(7);
        expect(ua).toBeGreaterThanOrEqual(7);
        expect(fitLabelSize('x'.repeat(200), opts)).toBe(7);
    });

    it('handles empty text', () => {
        expect(fitLabelSize('', opts)).toBe(12);
    });

    it('is monotonic in length', () => {
        expect(fitLabelSize('a'.repeat(20), opts)).toBeGreaterThanOrEqual(
            fitLabelSize('a'.repeat(25), opts)
        );
    });
});

describe('slotColumnCount', () => {
    it('uses one column up to 5 levels, two above', () => {
        expect(slotColumnCount(5)).toBe(1);
        expect(slotColumnCount(6)).toBe(2);
        expect(slotColumnCount(10)).toBe(2);
    });
});
