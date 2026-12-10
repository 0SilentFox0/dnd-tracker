import { describe, expect, it } from 'vitest';

import {
    crackPath,
    emissiveStrength,
    fbm,
    fieldCacheSize,
    hashString,
    heightField,
    mulberry32,
    paintSurface,
    surfaceField,
} from '../surface';

describe('surface noise', () => {
    it('mulberry32 is deterministic', () => {
        const a = mulberry32(7);

        const b = mulberry32(7);

        expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    });

    it('hashString is stable and distinguishes inputs', () => {
        expect(hashString('20|stone')).toBe(hashString('20|stone'));
        expect(hashString('20|stone')).not.toBe(hashString('12|stone'));
    });

    it('fbm stays in 0..1 and is deterministic', () => {
        for (let i = 0; i < 50; i++) {
            const v = fbm(i * 0.37, i * 0.91, 5, 4);

            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
            expect(v).toBe(fbm(i * 0.37, i * 0.91, 5, 4));
        }
    });

    it('heightField is deterministic, varies and respects size', () => {
        const opts = { seed: 3, frequency: 6, octaves: 4, contrast: 1 };

        const a = heightField(16, 8, opts);

        expect(a).toHaveLength(128);
        expect(Array.from(a)).toEqual(Array.from(heightField(16, 8, opts)));
        expect(new Set(a).size).toBeGreaterThan(10);
    });

    it('crackPath yields steps + 1 points', () => {
        expect(crackPath(mulberry32(1), 100, 100, 5)).toHaveLength(6);
    });
});

describe('emissiveStrength', () => {
    it('glows for light inks only', () => {
        expect(emissiveStrength('#e8c46a')).toBeGreaterThanOrEqual(0.2);
        expect(emissiveStrength('#ffffff')).toBeLessThanOrEqual(0.35);
        expect(emissiveStrength('#1a0f04')).toBe(0);
        expect(emissiveStrength('#4a2e1a')).toBe(0);
    });
});

describe('surface field cache', () => {
    it('returns the same field for the same key and tints per colour', () => {
        const a = surfaceField('marble', 8, 8, 5);

        expect(surfaceField('marble', 8, 8, 5)).toBe(a);

        const red = paintSurface('marble', 8, 8, 5, '#ff0000');

        const blue = paintSurface('marble', 8, 8, 5, '#0000ff');

        expect(red.height).toBe(blue.height);
        expect(red.rgba).not.toEqual(blue.rgba);
    });

    it('stays bounded', () => {
        for (let seed = 0; seed < 100; seed++) surfaceField('wood', 4, 4, seed);

        expect(fieldCacheSize()).toBeLessThanOrEqual(24);
    });
});
