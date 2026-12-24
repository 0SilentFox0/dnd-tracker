import { describe, expect, it } from 'vitest';

import { atlasDefines } from '../atlas-glsl';

import {
    ATLAS_GRADE,
    ATLAS_PALETTE,
    ATLAS_SEA_GRADE,
    ATLAS_SHADE,
    STAMP_GRADE,
} from '@/lib/constants/terrain/atlas';

const lum = (c: readonly number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

describe('atlas light palette', () => {
    it.each(['grass', 'dry', 'rock', 'beach'] as const)('%s is light and warm', (k) => {
        const c = ATLAS_PALETTE[k];

        expect(lum(c)).toBeGreaterThanOrEqual(k === 'grass' ? 0.42 : 0.44);
        expect(c[0]).toBeGreaterThanOrEqual(c[2] + 0.12 / 2);
    });

    it('snow is near white, canopy is mid green, sea is the light Inkarnate teal', () => {
        expect(lum(ATLAS_PALETTE.snow)).toBeGreaterThan(0.85);
        expect(lum(ATLAS_PALETTE.forestLight)).toBeGreaterThanOrEqual(0.36);
        expect(lum(ATLAS_PALETTE.seaDeep)).toBeLessThan(0.4);
        expect(lum(ATLAS_PALETTE.seaShallow)).toBeGreaterThan(lum(ATLAS_PALETTE.seaDeep));
    });

    it('shading does not darken flat land and stays light', () => {
        const flat = ATLAS_SHADE.lo + (ATLAS_SHADE.hi - ATLAS_SHADE.lo) * 0.67;

        expect(flat).toBeGreaterThanOrEqual(1);
        expect(ATLAS_SHADE.vignette).toBeLessThanOrEqual(0.15);
        expect(ATLAS_SHADE.cast + ATLAS_SHADE.cavity).toBeLessThanOrEqual(0.3);
    });

    it('expected mean land luminance after shading and grade clears the target', () => {
        const mean = (lum(ATLAS_PALETTE.grass) + lum(ATLAS_PALETTE.dry) + lum(ATLAS_PALETTE.rock)) / 3;

        expect(mean * (1 - ATLAS_SHADE.cast * 0.3)).toBeGreaterThan(0.45);
        expect(ATLAS_GRADE.desat).toBeLessThanOrEqual(0.1);
        expect(STAMP_GRADE.mul).toBeGreaterThanOrEqual(1);
    });

    it('race grounds: steppe sits between grass and dry, necrotic and cave are muted and dark', () => {
        const d = atlasDefines();

        expect(d).toContain('#define PAL_STEPPE vec3(');
        expect(d).toContain('#define PAL_NECRO vec3(');
        expect(d).toContain('#define PAL_CAVE vec3(');
        expect(ATLAS_PALETTE.steppe[0]).toBeGreaterThan(ATLAS_PALETTE.grass[0]);
        expect(ATLAS_PALETTE.steppe[0]).toBeLessThan(ATLAS_PALETTE.dry[0]);
        expect(lum(ATLAS_PALETTE.cave)).toBeLessThan(lum(ATLAS_PALETTE.necro));
        expect(lum(ATLAS_PALETTE.necro)).toBeLessThan(lum(ATLAS_PALETTE.grass));
    });

    it('emits shade defines', () => {
        expect(atlasDefines()).toContain('#define SHADE_VIGNETTE 0.12');
    });

    it('grades the sea with its own values, independent of the land grade', () => {
        expect(ATLAS_SEA_GRADE).toEqual({ desat: 0.12, warm: 0.04, lift: 0.09 });
        expect(atlasDefines()).toContain('#define SEA_GRADE_DESAT 0.12');
    });
});
