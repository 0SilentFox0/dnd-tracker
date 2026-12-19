import type { AtlasTone } from '@/lib/constants/terrain/atlas';
import { createTexture, type Program } from '@/lib/utils/canvas/terrain/gl';
import { createToneProgram } from '@/lib/utils/canvas/terrain/tone-program';
import type { BlurTargets } from '@/lib/utils/canvas/terrain/world/blur-pass';
import { HEIGHT_FS, RELIEF_VS, SHADE_FS } from '@/lib/utils/canvas/terrain/world/relief-glsl';
import { clamp } from '@/lib/utils/common/clamp';
import type { ReliefField } from '@/lib/utils/terrain/world/relief';
import type { TerrainScene } from '@/types/terrain';

const MAX_EDGE = 2048;

const MIN_EDGE = 8;

const H_MAX = 2;

const H_STEPS = 65535;

export const reliefRes = (size: { w: number; h: number }): { w: number; h: number } => {
    const long = Math.max(size.w, size.h, 1);

    const edge = Math.min(MAX_EDGE, Math.ceil(long / 2));

    const k = edge / long;

    return { w: Math.max(MIN_EDGE, Math.round(size.w * k)), h: Math.max(MIN_EDGE, Math.round(size.h * k)) };
};

export const packHeight = (h: number): [number, number] => {
    const v = Math.round((clamp(h, 0, H_MAX) / H_MAX) * H_STEPS);

    return [v >> 8, v & 255];
};

export const unpackHeight = (r: number, g: number): number => ((r * 256 + g) / H_STEPS) * H_MAX;

export interface ReliefPass {
    run(args: { fields: BlurTargets; scene: TerrainScene; seed: number }): void;
    readonly height: WebGLTexture;
    readonly shade: WebGLTexture;
    readHeight(): ReliefField;
    setTone(tone: AtlasTone): void;
    dispose(): void;
}

export function createReliefPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): ReliefPass | null {
    const heightTones = createToneProgram(gl, RELIEF_VS, HEIGHT_FS);

    const shadeTones = createToneProgram(gl, RELIEF_VS, SHADE_FS);

    let heightProg: Program;

    let shadeProg: Program;

    let tone: AtlasTone = 'inkarnate';

    try {
        heightProg = heightTones.get(tone);
        shadeProg = shadeTones.get(tone);
    } catch {
        return null;
    }

    const fbo = gl.createFramebuffer();

    const height = createTexture(gl);

    const shade = createTexture(gl);

    gl.bindTexture(gl.TEXTURE_2D, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    let size = { w: 0, h: 0 };

    let cached: ReliefField | null = null;

    function alloc(tex: WebGLTexture, s: { w: number; h: number }): void {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s.w, s.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }

    function bindTex(unit: number, name: string, prog: Program, tex: WebGLTexture): void {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(prog.uniform(name), unit);
    }

    function target(tex: WebGLTexture, prog: Program, seed: number): void {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.viewport(0, 0, size.w, size.h);
        gl.useProgram(prog.program);
        gl.uniform2f(prog.uniform('uOut'), size.w, size.h);
        gl.uniform1f(prog.uniform('uSeed'), seed);
    }

    function run({ fields, scene, seed }: { fields: BlurTargets; scene: TerrainScene; seed: number }): void {
        const next = reliefRes(scene.size);

        if (next.w !== size.w || next.h !== size.h) {
            size = next;
            alloc(height, size);
            alloc(shade, size);
        }

        const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;

        const prevView = gl.getParameter(gl.VIEWPORT) as Int32Array;

        const blendOn = gl.isEnabled(gl.BLEND);

        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.bindVertexArray(triVao);

        target(height, heightProg, seed);
        bindTex(0, 'uFields', heightProg, fields.fields);
        bindTex(1, 'uBiomeA', heightProg, fields.biomeA);
        bindTex(2, 'uRelief0', heightProg, fields.relief0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        target(shade, shadeProg, seed);
        bindTex(0, 'uHeight', shadeProg, height);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.bindVertexArray(null);

        if (blendOn) gl.enable(gl.BLEND);

        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
        gl.viewport(prevView[0], prevView[1], prevView[2], prevView[3]);
        gl.activeTexture(gl.TEXTURE0);
        cached = null;
    }

    function readHeight(): ReliefField {
        if (cached) return cached;

        const px = new Uint8Array(size.w * size.h * 4);

        const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, height, 0);
        gl.readPixels(0, 0, size.w, size.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);

        const data = new Float32Array(size.w * size.h);

        let max = 0;

        for (let i = 0; i < data.length; i++) {
            const v = unpackHeight(px[i * 4], px[i * 4 + 1]);

            data[i] = v;

            if (v > max) max = v;
        }

        cached = { w: size.w, h: size.h, data, max };

        return cached;
    }

    function dispose(): void {
        gl.deleteTexture(height);
        gl.deleteTexture(shade);
        gl.deleteFramebuffer(fbo);
        heightTones.dispose();
        shadeTones.dispose();
    }

    function setTone(next: AtlasTone): void {
        if (next === tone) return;

        try {
            const h = heightTones.get(next);

            shadeProg = shadeTones.get(next);
            heightProg = h;
        } catch (e) {
            console.error('terrain: relief tone program failed, keeping the previous one', e);

            return;
        }

        tone = next;
        cached = null;
    }

    return { run, height, shade, readHeight, setTone, dispose };
}
