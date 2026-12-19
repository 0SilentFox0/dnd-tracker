import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { ATLAS_CARPET, ATLAS_SHADE, ATLAS_TONES, atlasDefines, atlasTable, toneShader } from '@/lib/constants/terrain/atlas';
import { atlasToneOf } from '@/lib/constants/terrain/world-channels';

const PIN = readFileSync(join(__dirname, 'fixtures/atlas-defines-inkarnate.txt'), 'utf8');

describe('atlas tone', () => {
    const saved = ATLAS_TONES.bright;

    afterEach(() => {
        ATLAS_TONES.bright = saved;
    });

    it('keeps the inkarnate defines byte-identical to the pre-tone output', () => {
        expect(atlasDefines('inkarnate')).toBe(PIN);
        expect(atlasDefines()).toBe(PIN);
    });

    it('returns the base tables for inkarnate and for an empty bright', () => {
        expect(atlasTable('inkarnate', 'carpet')).toBe(ATLAS_CARPET);
        expect(atlasTable('bright', 'carpet')).toBe(ATLAS_CARPET);
        expect(atlasDefines('bright')).toBe(PIN);
    });

    it('merges overrides deeply and changes only the overridden define lines', () => {
        ATLAS_TONES.bright = { shade: { vignette: 0.3 }, carpet: { sets: { hills: { density: 0 } } } };

        const shade = atlasTable('bright', 'shade');

        expect(shade.vignette).toBe(0.3);
        expect(shade.lo).toBe(ATLAS_SHADE.lo);
        expect(atlasTable('bright', 'carpet').sets.hills.density).toBe(0);
        expect(atlasTable('bright', 'carpet').sets.forest.density).toBe(ATLAS_CARPET.sets.forest.density);

        const a = new Set(PIN.split('\n'));

        const b = atlasDefines('bright').split('\n');

        expect(b.filter((l) => !a.has(l))).toEqual(['#define SHADE_VIGNETTE 0.3']);
        expect(atlasTable('inkarnate', 'shade').vignette).toBe(ATLAS_SHADE.vignette);
    });

    it('swaps the inkarnate defines inside a shader source for the tone', () => {
        ATLAS_TONES.bright = { shade: { vignette: 0.3 } };

        const src = `head\n${atlasDefines()}\ntail`;

        expect(toneShader(src, 'inkarnate')).toBe(src);
        expect(toneShader(src, 'bright')).toBe(`head\n${atlasDefines('bright')}\ntail`);
    });
});

describe('atlasToneOf', () => {
    it('is the scene tone only for a painted world and inkarnate otherwise', () => {
        expect(atlasToneOf({ mode: 'world', atlasTone: 'bright' })).toBe('bright');
        expect(atlasToneOf({ mode: 'world', stampLook: 'painted', atlasTone: 'bright' })).toBe('bright');
        expect(atlasToneOf({ mode: 'world' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'world', stampLook: 'schematic', atlasTone: 'bright' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'battle', atlasTone: 'bright' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'location', atlasTone: 'bright' })).toBe('inkarnate');
    });
});
