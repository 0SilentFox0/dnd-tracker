import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { atlasDefines, toneShader } from '../atlas-glsl';

import {
    ATLAS_CARPET,
    ATLAS_SHADE,
    ATLAS_TONES,
    atlasTable,
} from '@/lib/constants/terrain/atlas';
import { atlasToneOf } from '@/lib/constants/terrain/world-channels';

const PIN = readFileSync(join(__dirname, 'fixtures/atlas-defines-inkarnate.txt'), 'utf8');

describe('atlas tone', () => {
    const saved = ATLAS_TONES.bright;

    afterEach(() => {
        ATLAS_TONES.bright = saved;
    });

    it('keeps the pre-tone inkarnate defines unchanged and only appends the glow and look defines (glow and glints off, magic ground and weather on in muted colours)', () => {
        const now = atlasDefines('inkarnate').split('\n');

        expect(atlasDefines()).toBe(atlasDefines('inkarnate'));
        expect(now).toEqual(PIN.split('\n'));

        const glow = now.filter((l) => /^#define (GLOW_|PAL_GLOW|STAMP_HUE_|WEATHER_|MOTE|NECRO_GLOW_|PAL_NECRO_GLOW|ENCHANT_|PAL_ENCHANT)/.test(l));

        expect(glow.length).toBeGreaterThan(0);

        const head = now.filter((l) => !/^#define (SAND_|PAL_SAND_|STEPPE_)/.test(l));

        expect(head.slice(-glow.length)).toEqual(glow);
        expect(now.slice(-16).every((l) => /^#define (SAND_|PAL_SAND_|STEPPE_)/.test(l))).toBe(true);
        expect(now).toContain('#define GLOW_K 0.0');
        expect(now).toContain('#define GLOW_ON 0');
        expect(now).toContain('#define MOTES_ON 1');
        expect(now).toContain('#define WEATHER_ON 1');
    });

    it('returns the base tables for inkarnate and the merged ones for bright', () => {
        expect(atlasTable('inkarnate', 'carpet')).toBe(ATLAS_CARPET);
        expect(atlasTable('bright', 'carpet').mountSize.core).toBe(1.05);
        expect(atlasTable('bright', 'carpet').sets.mount.rangeWeight).toBe(0.4);
        expect(atlasTable('bright', 'carpet').sets.hills.density).toBe(0);
        expect(atlasTable('bright', 'carpet').sets.forest.density).toBe(ATLAS_CARPET.sets.forest.density);
        expect(atlasTable('inkarnate', 'carpet').sets.mount.rangeWeight).toBe(0);
    });

    it('bright switches the glow on, removes ripples and keeps the sea light', () => {
        const d = atlasDefines('bright');

        expect(d).toContain('#define GLOW_ON 1');
        expect(d).toContain('#define GLOW_K 1.0');
        expect(d).toContain('#define COAST_RIPPLE_W 0.001');
        expect(d).toContain('#define PAL_SEA_DEEP vec3(0.47,0.67,0.86)');
        expect(d).toContain('#define SHADE_VIGNETTE 0.0');
        expect(d).toContain('#define MOTES_ON 1');
        expect(d).toContain('#define NECRO_GLOW_ON 1');
        expect(d).toContain('#define ENCHANT_ON 1');
        expect(d).toContain('#define WEATHER_ON 1');
        expect(d).not.toContain('WAVE_SPEED');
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
        expect(atlasToneOf({ mode: 'world', style: 'color', atlasTone: 'bright' })).toBe('bright');
        expect(atlasToneOf({ mode: 'world', style: 'color', stampLook: 'painted', atlasTone: 'bright' })).toBe('bright');
        expect(atlasToneOf({ mode: 'world', style: 'color' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'world', style: 'color', stampLook: 'schematic', atlasTone: 'bright' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'battle', style: 'color', atlasTone: 'bright' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'location', style: 'color', atlasTone: 'bright' })).toBe('inkarnate');
        expect(atlasToneOf({ mode: 'world', style: 'ink', atlasTone: 'bright' })).toBe('inkarnate');
    });
});
