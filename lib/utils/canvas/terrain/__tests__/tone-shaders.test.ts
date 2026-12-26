import { describe, expect, it } from 'vitest';

import { atlasDefines, toneShader } from '@/lib/constants/terrain/atlas-glsl';
import { STAMP_FS } from '@/lib/utils/canvas/terrain/shaders';
import { WORLD_ANIM_FS } from '@/lib/utils/canvas/terrain/world/anim-renderer';
import { HEIGHT_FS, SHADE_FS } from '@/lib/utils/canvas/terrain/world/glsl/relief-glsl';
import { WORLD_FS, WORLD_FX_FS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import { RIVER_FS } from '@/lib/utils/canvas/terrain/world/river-layer';

const SHADERS = { WORLD_FS, WORLD_FX_FS, HEIGHT_FS, SHADE_FS, RIVER_FS, STAMP_FS, WORLD_ANIM_FS };

describe('tone shaders', () => {
    it.each(Object.entries(SHADERS))('%s swaps to the bright defines', (_name, src) => {
        const bright = toneShader(src, 'bright');

        expect(bright).not.toBe(src);
        expect(bright).toContain(atlasDefines('bright'));
        expect(bright).not.toContain(atlasDefines('inkarnate'));
    });

    it('throws for a non-inkarnate tone when the defines are missing', () => {
        expect(() => toneShader('void main(){}', 'bright')).toThrow(/atlasDefines/);
        expect(toneShader('void main(){}', 'inkarnate')).toBe('void main(){}');
    });
});
