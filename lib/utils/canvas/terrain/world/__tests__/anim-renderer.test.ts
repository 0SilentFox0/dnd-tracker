import { describe, expect, it } from 'vitest';

import { WORLD_ANIM_FS } from '../anim-renderer';
import { WORLD_FS, WORLD_FX_FS } from '../shaders';

describe('WORLD_ANIM_FS', () => {
    it('carries waves, glints and the FX pass', () => {
        expect(WORLD_ANIM_FS).toContain('ring(');
        expect(WORLD_ANIM_FS).toContain('flakes(');
        expect(WORLD_ANIM_FS).toContain('fxAccum(');
    });

    it('reads only the anim mask and has no vignette', () => {
        expect(WORLD_ANIM_FS).not.toContain('tSea');
        expect(WORLD_ANIM_FS).not.toContain('uFields');
        expect(WORLD_ANIM_FS).not.toContain('1.41421');
        expect(WORLD_ANIM_FS.match(/uniform sampler2D/g)).toHaveLength(3);
    });

    it('draws the atlas wave colour without glints in the painted look and fades rings over calm water', () => {
        expect(WORLD_ANIM_FS).toContain('waves4s(wm,mix(1.,WAVE_SPEED,uLook))');
        expect(WORLD_ANIM_FS).toContain('WAVE_COLOR');
        expect(WORLD_ANIM_FS).toContain('*(1.-uLook)');
        expect(WORLD_ANIM_FS).toContain('uMask3');
        expect(WORLD_FS).toContain('float waves4(');
    });

    it('draws bright-tone rings darker than the glow, drifts the open sea and adds motes from the third section', () => {
        expect(WORLD_ANIM_FS).toContain('WAVE_COLOR_BRIGHT');
        expect(WORLD_ANIM_FS).toContain('SEA_DRIFT_K');
        expect(WORLD_ANIM_FS).toContain('WAVE_SPEED');
        expect(WORLD_ANIM_FS).toContain('motes(px,t,smoothstep(.15,.65,m3.b)');
        expect(WORLD_FS).toContain('WAVE_COLOR_BRIGHT');
        expect(WORLD_FS).toContain('SEA_DRIFT_K');
        expect(WORLD_FS).toContain('uTime*.12*speed');
        expect(WORLD_FS).toContain('fract(uTime*.07*mix(1.,WAVE_SPEED,uLook))');
        expect(WORLD_FX_FS).toContain('vec4 motes(');
        expect(WORLD_FX_FS).toContain('texture(uBiomeD,vUv).r');
    });

    it('shares its GLSL helpers with the editor shaders', () => {
        for (const fn of ['float fbm(', 'float ring(']) {
            expect(WORLD_FS).toContain(fn);
            expect(WORLD_ANIM_FS).toContain(fn);
        }

        expect(WORLD_FX_FS).toContain('vec4 fxAccum(');
        expect(WORLD_FX_FS).toContain('vec4 fx2Accum(');
        expect(WORLD_FX_FS).toContain('uniform sampler2D uFx2;');
        expect(WORLD_ANIM_FS).toContain('vec4 fx2Accum(');
    });
});
