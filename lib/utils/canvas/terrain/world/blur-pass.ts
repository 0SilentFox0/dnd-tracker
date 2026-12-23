import { WORLD_BLUR, type WorldChannel, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createProgram, createTexture, type Program } from '@/lib/utils/canvas/terrain/gl';
import { BLUR_FS, WORLD_VS } from '@/lib/utils/canvas/terrain/world/shaders';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { blurPlan, landSigma, maskSigma } from '@/lib/utils/terrain/world/blur';
import { blurScissors } from '@/lib/utils/terrain/world/blur-region';

export interface BlurTargets {
    fields: WebGLTexture;
    biomeA: WebGLTexture;
    biomeB: WebGLTexture;
    fx: WebGLTexture;
    water: WebGLTexture;
    biomeC: WebGLTexture;
    biomeD: WebGLTexture;
    fx2: WebGLTexture;
    relief0: WebGLTexture;
}

interface BlurJob {
    channel: WorldChannel;
    protoSigma: number;
    target: keyof BlurTargets;
    out: 0 | 1 | 2 | 3;
}

export const BLUR_JOBS: readonly BlurJob[] = [
    { channel: 'land', protoSigma: WORLD_BLUR.land[0], target: 'fields', out: 0 },
    { channel: 'land', protoSigma: WORLD_BLUR.land[1], target: 'fields', out: 1 },
    { channel: 'land', protoSigma: WORLD_BLUR.land[2], target: 'fields', out: 2 },
    { channel: 'desert', protoSigma: WORLD_BLUR.desert, target: 'biomeA', out: 0 },
    { channel: 'snow', protoSigma: WORLD_BLUR.snow, target: 'biomeA', out: 1 },
    { channel: 'forest', protoSigma: WORLD_BLUR.forest, target: 'biomeA', out: 2 },
    { channel: 'mount', protoSigma: WORLD_BLUR.mount, target: 'biomeA', out: 3 },
    { channel: 'swamp', protoSigma: WORLD_BLUR.swamp, target: 'biomeB', out: 0 },
    { channel: 'jungle', protoSigma: WORLD_BLUR.jungle, target: 'biomeB', out: 1 },
    { channel: 'savanna', protoSigma: WORLD_BLUR.savanna, target: 'biomeB', out: 2 },
    { channel: 'volcanic', protoSigma: WORLD_BLUR.volcanic, target: 'biomeB', out: 3 },
    { channel: 'blizzard', protoSigma: WORLD_BLUR.blizzard, target: 'fx', out: 0 },
    { channel: 'hell', protoSigma: WORLD_BLUR.hell, target: 'fx', out: 1 },
    { channel: 'lagoon', protoSigma: WORLD_BLUR.lagoon, target: 'fx', out: 2 },
    { channel: 'shallow', protoSigma: WORLD_BLUR.shallow, target: 'water', out: 0 },
    { channel: 'deep', protoSigma: WORLD_BLUR.deep, target: 'water', out: 1 },
    { channel: 'ice', protoSigma: WORLD_BLUR.ice, target: 'water', out: 2 },
    { channel: 'cursed', protoSigma: WORLD_BLUR.cursed, target: 'water', out: 3 },
    { channel: 'badlands', protoSigma: WORLD_BLUR.badlands, target: 'biomeC', out: 0 },
    { channel: 'ash', protoSigma: WORLD_BLUR.ash, target: 'biomeC', out: 1 },
    { channel: 'steppe', protoSigma: WORLD_BLUR.steppe, target: 'biomeC', out: 2 },
    { channel: 'glowmoss', protoSigma: WORLD_BLUR.glowmoss, target: 'biomeC', out: 3 },
    { channel: 'crystal', protoSigma: WORLD_BLUR.crystal, target: 'fx', out: 3 },
    { channel: 'fog', protoSigma: WORLD_BLUR.fog, target: 'fx2', out: 0 },
    { channel: 'storm', protoSigma: WORLD_BLUR.storm, target: 'fx2', out: 1 },
    { channel: 'sandstorm', protoSigma: WORLD_BLUR.sandstorm, target: 'fx2', out: 2 },
    { channel: 'arcane', protoSigma: WORLD_BLUR.arcane, target: 'fx2', out: 3 },
    { channel: 'hills', protoSigma: WORLD_BLUR.hills, target: 'relief0', out: 0 },
    { channel: 'cloud', protoSigma: WORLD_BLUR.cloud, target: 'relief0', out: 1 },
    { channel: 'necrotic', protoSigma: WORLD_BLUR.necrotic, target: 'biomeD', out: 0 },
    { channel: 'cave', protoSigma: WORLD_BLUR.cave, target: 'biomeD', out: 1 },
];

const TARGET_KEYS: readonly (keyof BlurTargets)[] = ['fields', 'biomeA', 'biomeB', 'fx', 'water', 'biomeC', 'biomeD', 'fx2', 'relief0'];

export interface BlurPass {
    /** With `dirty` (mask px) only the region those pixels can influence is recomputed; targets keep their other pixels. */
    run(maskTex: WebGLTexture[], maskSize: { w: number; h: number }, worldScale?: number, dirty?: DirtyRect | null): BlurTargets;
    dispose(): void;
}

/** What the pass draws into: the targets it hands out and the half-way texture. */
function createBlurSurfaces(gl: WebGL2RenderingContext) {
    let targets: BlurTargets | null = null;

    let targetSize = { w: 0, h: 0 };

    const mid = createTexture(gl);

    let midSize = { w: 0, h: 0 };

    const release = (t: BlurTargets) => TARGET_KEYS.forEach((k) => gl.deleteTexture(t[k]));

    return {
        mid,
        /** `fresh`: the targets are new and hold nothing yet. */
        targetsOf(size: { w: number; h: number }): { out: BlurTargets; fresh: boolean } {
            if (targets && targetSize.w === size.w && targetSize.h === size.h) return { out: targets, fresh: false };

            if (targets) release(targets);

            const out = {} as BlurTargets;

            for (const k of TARGET_KEYS) {
                const tex = createTexture(gl);

                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size.w, size.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                out[k] = tex;
            }

            targets = out;
            targetSize = { ...size };

            return { out, fresh: true };
        },
        sizeMid(w: number, h: number): void {
            if (midSize.w === w && midSize.h === h) return;

            gl.bindTexture(gl.TEXTURE_2D, mid);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
            midSize = { w, h };
        },
        dispose(): void {
            if (targets) release(targets);

            targets = null;
            gl.deleteTexture(mid);
        },
    };
}

export function createBlurPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): BlurPass | null {
    let prog: Program;

    try {
        prog = createProgram(gl, WORLD_VS, BLUR_FS);
    } catch {
        return null;
    }

    const fbo = gl.createFramebuffer();

    const surfaces = createBlurSurfaces(gl);

    function pass(
        src: WebGLTexture,
        dst: WebGLTexture,
        dstSize: { w: number; h: number },
        chan: number[],
        dir: [number, number],
        plan: { sigma: number; radius: number },
        scissor?: DirtyRect,
    ): void {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0);
        gl.viewport(0, 0, dstSize.w, dstSize.h);

        if (scissor) gl.scissor(scissor.x0, scissor.y0, scissor.x1 - scissor.x0, scissor.y1 - scissor.y0);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src);
        gl.uniform1i(prog.uniform('uSrc'), 0);
        gl.uniform4fv(prog.uniform('uChan'), chan);
        gl.uniform2f(prog.uniform('uDir'), dir[0], dir[1]);
        gl.uniform2f(prog.uniform('uInv'), 1 / dstSize.w, 1 / dstSize.h);
        gl.uniform1f(prog.uniform('uSigma'), plan.sigma);
        gl.uniform1i(prog.uniform('uRadius'), plan.radius);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function run(maskTex: WebGLTexture[], maskSize: { w: number; h: number }, worldScale = 1, dirty: DirtyRect | null = null): BlurTargets {
        const { out, fresh } = surfaces.targetsOf(maskSize);

        const partial = !!dirty && !fresh;

        const prevFbo = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;

        const prevView = gl.getParameter(gl.VIEWPORT) as Int32Array;

        const blendOn = gl.isEnabled(gl.BLEND);

        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.useProgram(prog.program);
        gl.bindVertexArray(triVao);
        gl.clearColor(0, 0, 0, 0);

        if (!partial) {
            for (const k of TARGET_KEYS) {
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out[k], 0);
                gl.clear(gl.COLOR_BUFFER_BIT);
            }
        } else {
            gl.enable(gl.SCISSOR_TEST);
        }

        for (const job of BLUR_JOBS) {
            const slot = worldSlot(job.channel);

            const src = maskTex[slot.mask];

            if (!src) continue;

            const plan = blurPlan(
                job.channel === 'land'
                    ? landSigma(job.protoSigma, maskSize, worldScale)
                    : maskSigma(job.protoSigma, maskSize),
            );

            const hw = Math.max(1, Math.ceil(maskSize.w / plan.down));

            const hh = Math.max(1, Math.ceil(maskSize.h / plan.down));

            const chan = [0, 0, 0, 0];

            chan[slot.channel] = 1;

            surfaces.sizeMid(hw, hh);
            gl.colorMask(true, true, true, true);

            const region = partial && dirty ? blurScissors(dirty, maskSize, { w: hw, h: hh }, plan) : undefined;

            pass(src, surfaces.mid, { w: hw, h: hh }, chan, [1 / hw, 0], plan, region?.mid);

            const mask = [false, false, false, false];

            mask[job.out] = true;
            gl.colorMask(mask[0], mask[1], mask[2], mask[3]);
            pass(surfaces.mid, out[job.target], maskSize, [1, 0, 0, 0], [0, 1 / hh], plan, region?.out);
        }

        if (partial) gl.disable(gl.SCISSOR_TEST);

        gl.colorMask(true, true, true, true);

        if (blendOn) gl.enable(gl.BLEND);

        gl.bindFramebuffer(gl.FRAMEBUFFER, prevFbo);
        gl.viewport(prevView[0], prevView[1], prevView[2], prevView[3]);
        gl.bindVertexArray(null);

        return out;
    }

    function dispose(): void {
        surfaces.dispose();
        gl.deleteFramebuffer(fbo);
        gl.deleteProgram(prog.program);
    }

    return { run, dispose };
}
