import { describe, expect, it } from 'vitest';

import { imageTone, pickVariant, type Tone } from '../variant-tone';

const px = (r: number, g: number, b: number, a = 255) => [r, g, b, a];

describe('imageTone', () => {
    it('autumn for orange/red crowns, green for green ones, ignoring transparent pixels', () => {
        expect(imageTone([...px(220, 120, 30), ...px(200, 40, 30), ...px(0, 255, 0, 0)])).toBe('autumn');
        expect(imageTone([...px(40, 140, 50), ...px(30, 110, 40), ...px(220, 120, 30, 0)])).toBe('green');
        expect(imageTone([])).toBe('green');
    });
});

describe('pickVariant', () => {
    const tones: Record<string, Tone> = { a: 'autumn', b: 'green', c: 'green' };

    const tone = (n: string) => tones[n];

    it('is v modulo the pool; green-only unless autumn is allowed', () => {
        expect(pickVariant(['a', 'b', 'c'], 4, true, tone)).toBe('b');
        expect(pickVariant(['a', 'b', 'c'], 4, false, tone)).toBe('b');
        expect(pickVariant(['a', 'b', 'c'], 3, false, tone)).toBe('c');
        expect(pickVariant(['a', 'b', 'c'], 5, false, tone)).toBe('c');
    });

    it('falls back to every variant when none is green or tones are unknown', () => {
        expect(pickVariant(['a'], 2, false, tone)).toBe('a');
        expect(pickVariant(['x', 'y'], 1, false, () => undefined)).toBe('y');
    });
});

describe('pickVariant want', () => {
    const tones: Record<string, 'autumn' | 'green'> = { a: 'green', b: 'autumn', c: 'autumn' };

    it('picks only variants of the wanted tone', () => {
        expect(pickVariant(['a', 'b', 'c'], 0, false, (n) => tones[n], 'autumn')).toBe('b');
        expect(pickVariant(['a', 'b', 'c'], 1, false, (n) => tones[n], 'autumn')).toBe('c');
    });

    it('falls back to every variant when none has the wanted tone', () => {
        expect(pickVariant(['a'], 0, false, (n) => tones[n], 'autumn')).toBe('a');
    });
});
