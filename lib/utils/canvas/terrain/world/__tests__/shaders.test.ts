import { describe, expect, it } from 'vitest';

import { BLUR_FS, WORLD_FS, WORLD_FX_FS } from '../shaders';

const samplers = (src: string) => src.match(/uniform sampler2D/g)?.length ?? 0;

describe('world shaders', () => {
    it('WORLD_FS reads packed fields and has 11 samplers', () => {
        expect(WORLD_FS).toContain('uPxScale');
        expect(WORLD_FS).toContain('uAnim');
        expect(WORLD_FS).toContain('tBog');
        expect(WORLD_FS).not.toContain('uniform sampler2D l0');
        expect(samplers(WORLD_FS)).toBe(11);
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
