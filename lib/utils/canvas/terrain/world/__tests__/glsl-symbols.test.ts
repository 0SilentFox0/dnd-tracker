import { describe, expect, it } from 'vitest';

import { WORLD_ANIM_FS } from '../anim-renderer';
import { RIVER_FS } from '../river-layer';
import { undefinedGlslSymbols } from './glsl-symbols';

import { WORLD_FS, WORLD_FX_FS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';

describe('composed world shaders', () => {
    it('the checker flags a missing function and define', () => {
        expect(undefinedGlslSymbols('void main(){float a=nope(1.)*MISSING_K;}')).toEqual(['nope', 'MISSING_K']);
        expect(undefinedGlslSymbols('#define K 1.\nfloat f(float x){return x*K;}\nvoid main(){f(1.);}')).toEqual([]);
    });

    it.each([
        ['WORLD_ANIM_FS', WORLD_ANIM_FS],
        ['WORLD_FS', WORLD_FS],
        ['WORLD_FX_FS', WORLD_FX_FS],
        ['RIVER_FS', RIVER_FS],
    ])('%s uses only symbols it defines', (_name, src) => {
        expect(undefinedGlslSymbols(src)).toEqual([]);
    });
});
