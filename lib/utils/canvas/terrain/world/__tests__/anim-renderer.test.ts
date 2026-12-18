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
        expect(WORLD_ANIM_FS).toContain('waves4(wm)');
        expect(WORLD_ANIM_FS).toContain('WAVE_COLOR');
        expect(WORLD_ANIM_FS).toContain('*(1.-uLook)');
        expect(WORLD_ANIM_FS).toContain('uMask3');
        expect(WORLD_FS).toContain('float waves4(');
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
