import { type AtlasTone } from '@/lib/constants/terrain/atlas';
import { toneShader } from '@/lib/constants/terrain/atlas-glsl';
import { createProgram, type Program } from '@/lib/utils/canvas/gl';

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

export interface ToneSet<K extends string> {
    readonly current: Readonly<Record<K, Program>>;
    /** False when the tone stays: it is the same one, or one of its programs does not compile. */
    setTone(tone: AtlasTone): boolean;
    dispose(): void;
}

/** Programs that change tone together. Throws when an inkarnate program fails to compile. */
export function createToneSet<K extends string>(gl: WebGL2RenderingContext, name: string, vs: string, shaders: Record<K, string>): ToneSet<K> {
    const keys = Object.keys(shaders) as K[];

    const tones = keys.map((k) => createToneProgram(gl, vs, shaders[k]));

    const programsOf = (t: AtlasTone) => Object.fromEntries(keys.map((k, i) => [k, tones[i].get(t)])) as Record<K, Program>;

    let tone: AtlasTone = 'inkarnate';

    let current = programsOf(tone);

    return {
        get current() {
            return current;
        },
        setTone(next) {
            if (next === tone) return false;

            try {
                current = programsOf(next);
            } catch (e) {
                console.error(`terrain: ${name} tone program failed, keeping the previous one`, e);

                return false;
            }

            tone = next;

            return true;
        },
        dispose() {
            tones.forEach((t) => t.dispose());
        },
    };
}
