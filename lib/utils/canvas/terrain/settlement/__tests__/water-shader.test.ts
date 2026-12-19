import { describe, expect, it } from 'vitest';

import { SETTLEMENT_COMPOSITE_FS, SETTLEMENT_WATER_FS } from '@/lib/utils/canvas/terrain/settlement/water-shader';

describe('settlement shaders', () => {
    it('keeps the prototype water maths', () => {
        for (const token of ['uM', 'uF', 'uT', 'uStyle', 'ring', 'foam', 'streak', 'uView']) expect(SETTLEMENT_WATER_FS).toContain(token);
    });

    it('derives its position from the scene view, not from a quad uv', () => {
        expect(SETTLEMENT_WATER_FS).not.toContain('vUv');
        expect(SETTLEMENT_WATER_FS).toContain('gl_FragCoord');
    });

    it('composites the content and the 36% vignette starting at 55%', () => {
        expect(SETTLEMENT_COMPOSITE_FS).toContain('.36');
        expect(SETTLEMENT_COMPOSITE_FS).toContain('.55');
    });

    it('uses float literals only in comparisons', () => {
        expect(SETTLEMENT_COMPOSITE_FS).not.toMatch(/[<>]\s*[01]\)/);
        expect(SETTLEMENT_WATER_FS).not.toMatch(/[<>]\s*[01]\)/);
    });
});
