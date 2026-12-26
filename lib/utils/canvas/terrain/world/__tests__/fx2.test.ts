import { describe, expect, it } from 'vitest';

import { fxPxScale } from '../pass';

import { refScale } from '@/lib/constants/terrain/world-channels';
import { GLSL_FX2 } from '@/lib/utils/canvas/terrain/world/glsl/fx2-glsl';

const scene = (worldScale: number) => ({ size: { w: 1536, h: 1536 }, worldScale }) as never;

describe('fx pixel scale', () => {
    it('widens particles when a screen px covers several ref-px', () => {
        const rs = refScale({ w: 1536, h: 1536 }, 3);

        expect(fxPxScale({ zoom: rs / 3.3 }, scene(3))).toBeCloseTo(2.2, 1);
    });

    it('never goes below 1 when zoomed in', () => {
        expect(fxPxScale({ zoom: 4 }, scene(1))).toBe(1);
    });
});

describe('storm and sandstorm shader', () => {
    it('samples particles in fx-px and uses the stronger rain', () => {
        expect(GLSL_FX2).toContain('uFxPx');
        expect(GLSL_FX2).not.toContain('*.45),acc);}');
        expect(GLSL_FX2).toContain('420.');
    });
});
