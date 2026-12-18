import { describe, expect, it } from 'vitest';

import { BLUR_FS, WORLD_FS, WORLD_FX_FS } from '../shaders';

const samplers = (src: string) => src.match(/uniform (highp )?sampler\w+/g)?.length ?? 0;

describe('world shaders', () => {
    it('WORLD_FS reads packed fields and the ground texture array within the sampler budget', () => {
        expect(WORLD_FS).toContain('uPxScale');
        expect(WORLD_FS).toContain('uAnim');
        expect(WORLD_FS).toContain('uniform highp sampler2DArray uGround');
        expect(WORLD_FS).not.toContain('tBog');
        expect(WORLD_FS).not.toContain('uniform sampler2D l0');
        expect(samplers(WORLD_FS)).toBe(8);
        expect(samplers(WORLD_FS)).toBeLessThanOrEqual(16);
    });

    it('mixes the grounds in the fixed priority order, snow last', () => {
        const order = ['sav*.9', 'stp*.92', 'jun*.92', 'swp*.92', 'des*.95', 'bad*.95', 'ash*.95', 'vol*.95', 'gmo*.95', 'crs*.95', 'snw*.95'];

        const at = order.map((k) => WORLD_FS.indexOf(k));

        expect(at.every((i) => i > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });

    it('keeps volcanic ground at least 0.55 of the grass luminance', () => {
        expect(WORLD_FS).toContain('vc*=clamp(lum(g)*.55/max(lum(vc),.01),1.,4.)');
    });

    it('new grounds have ink patterns and emissive effects only in the anim pass', () => {
        for (const v of ['bad*.6', 'ash*.55', 'stp*.6', 'gmo*.55', 'crs*.6']) expect(WORLD_FS).toContain(v);

        expect(WORLD_FS).toMatch(/gmo\*uAnim/);
        expect(WORLD_FS).toMatch(/crs\*uAnim/);
    });

    it('WORLD_FS shades the water channels', () => {
        for (const name of ['uWater', 'shF', 'dpF', 'icF', 'cuF', 'lgF', 'vor(']) {
            expect(WORLD_FS).toContain(name);
        }
    });

    it('WORLD_FX_FS carries the vignette and animation gate', () => {
        expect(WORLD_FX_FS).toContain('1.41421');
        expect(WORLD_FX_FS).toContain('uAnim');
    });

    it('BLUR_FS is parametrised by sigma and direction', () => {
        expect(BLUR_FS).toContain('uSigma');
        expect(BLUR_FS).toContain('uDir');
    });
});
