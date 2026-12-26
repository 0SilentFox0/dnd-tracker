// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

import { createSettlementAnimRenderer } from '@/lib/utils/canvas/terrain/settlement/water/anim-renderer';
import { GLSL_WATER_NOISE, SETTLEMENT_ANIM_FS } from '@/lib/utils/canvas/terrain/settlement/water/shader';

describe('settlement anim renderer', () => {
    it('is null without webgl2', () => {
        const mask = { rgba: new Uint8ClampedArray(16), w: 2, h: 2, style: 'color' as const, su: { w: 1400, h: 1000 } };

        expect(createSettlementAnimRenderer(document.createElement('canvas'), mask)).toBeNull();
    });

    it('keeps the player water shader on the prototype maths', () => {
        for (const token of ['ring', 'streak', 'foam', 'uStyle', 'smoothstep(.45,.55', GLSL_WATER_NOISE]) expect(SETTLEMENT_ANIM_FS).toContain(token);
    });
});
