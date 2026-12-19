import { type AtlasTone, toneShader } from '@/lib/constants/terrain/atlas';
import { createProgram, type Program } from '@/lib/utils/canvas/terrain/gl';

export interface ToneProgram {
    get(tone: AtlasTone): Program;
    dispose(): void;
}

// One compiled program per tone, built on first use; shader sources carry the inkarnate defines.
export function createToneProgram(gl: WebGL2RenderingContext, vs: string, fs: string): ToneProgram {
    const made = new Map<AtlasTone, Program>();

    return {
        get(tone) {
            let p = made.get(tone);

            if (!p) {
                p = createProgram(gl, vs, toneShader(fs, tone));
                made.set(tone, p);
            }

            return p;
        },
        dispose() {
            made.forEach((p) => gl.deleteProgram(p.program));
            made.clear();
        },
    };
}
