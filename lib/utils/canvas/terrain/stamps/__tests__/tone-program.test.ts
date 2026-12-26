import { afterEach, describe, expect, it, vi } from 'vitest';

import { ATLAS_TONES } from '@/lib/constants/terrain/atlas';
import { atlasDefines } from '@/lib/constants/terrain/atlas-glsl';

const created: string[] = [];

vi.mock('@/lib/utils/canvas/gl', () => ({
    createProgram: (_gl: unknown, _vs: string, fs: string) => {
        created.push(fs);

        return { program: { fs }, uniform: () => null };
    },
}));

const { createToneProgram } = await import('@/lib/utils/canvas/terrain/stamps/tone-program');

describe('createToneProgram', () => {
    const saved = ATLAS_TONES.bright;

    afterEach(() => {
        ATLAS_TONES.bright = saved;
    });

    it('compiles once per tone and reuses it', () => {
        ATLAS_TONES.bright = { shade: { vignette: 0.3 } };

        const deleted: unknown[] = [];

        const gl = { deleteProgram: (p: unknown) => deleted.push(p) } as unknown as WebGL2RenderingContext;

        const tp = createToneProgram(gl, 'vs', `x\n${atlasDefines()}\ny`);

        const a = tp.get('inkarnate');

        const b = tp.get('bright');

        expect(a).not.toBe(b);
        expect(tp.get('inkarnate')).toBe(a);
        expect(tp.get('bright')).toBe(b);
        expect(created).toHaveLength(2);
        expect(created[1]).toContain('#define SHADE_VIGNETTE 0.3');

        tp.dispose();

        expect(deleted).toHaveLength(2);
    });
});
