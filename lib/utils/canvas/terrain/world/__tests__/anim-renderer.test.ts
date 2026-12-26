import { describe, expect, it } from 'vitest';

import { WORLD_ANIM_FS } from '../anim-renderer';

import {
    WORLD_FS,
    WORLD_FX_FS,
} from '@/lib/utils/canvas/terrain/world/glsl/shaders';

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
        expect(WORLD_ANIM_FS.match(/uniform sampler2D/g)).toHaveLength(4);
    });

    it('draws the schematic sea (same rings, colour and glints) in the painted look and fades rings over calm water', () => {
        expect(WORLD_ANIM_FS).toContain('waves4(wm)*.6*(1.-land)*calm');
        expect(WORLD_ANIM_FS).toContain('vec3(.8,.92,.92)*wa');
        expect(WORLD_ANIM_FS).not.toContain('WAVE_SPEED');
        expect(WORLD_ANIM_FS).not.toContain('SEA_DRIFT');
        expect(WORLD_ANIM_FS).toContain('uMask3');
        expect(WORLD_FS).toContain('float waves4(');
        expect(WORLD_FS).toContain('fract(uTime*.07)');
    });

    it('keeps a sea halo under the rings in the bright tone and adds motes and weather from the extra sections', () => {
        expect(WORLD_ANIM_FS).toContain('waves4h(wm)');
        expect(WORLD_ANIM_FS).toContain('motes(px,t,smoothstep(.15,.65,m3.b)');
        expect(WORLD_ANIM_FS).toContain('weather(px,t,smoothstep(.3,.7,m4.r)');
        expect(WORLD_FX_FS).toContain('vec4 motes(');
        expect(WORLD_FX_FS).toContain('texture(uBiomeD,vUv).r');
        expect(WORLD_FX_FS).toContain('texture(uBiomeA,vUv)');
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
