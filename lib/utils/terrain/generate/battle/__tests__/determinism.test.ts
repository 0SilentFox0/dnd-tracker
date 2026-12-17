import { describe, expect, it } from 'vitest';

import { make } from './helpers';

describe('generateBattleTerrain determinism', () => {
    it('gives the same scene and masks for the same input', () => {
        const a = make(42);

        const b = make(42);

        expect(a.scene).toEqual(b.scene);
        expect(a.masks.data.map((m) => [...m])).toEqual(b.masks.data.map((m) => [...m]));
    });

    it('differs for another seed', () => {
        expect(make(42).scene).not.toEqual(make(43).scene);
    });
});
