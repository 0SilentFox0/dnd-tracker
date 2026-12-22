import type { AtlasTone } from '@/lib/constants/terrain/atlas';
import {
    GROUND_LAYER_EDGE,
    PROTO_MASK_EDGE,
    refScaleOf,
    stampLookOf,
    WORLD_GROUND_LAYERS,
    WORLD_MASK_COUNT,
    WORLD_REF_EDGE,
    WORLD_TEXTURES,
    worldScaleOf,
} from '@/lib/constants/terrain/world-channels';
import {
    bindUnit,
    createTexture,
    type Program,
    uploadImage,
} from '@/lib/utils/canvas/terrain/gl';
import { createToneProgram } from '@/lib/utils/canvas/terrain/tone-program';
import { type BlurPass, type BlurTargets, createBlurPass } from '@/lib/utils/canvas/terrain/world/blur-pass';
import { createGroundArray, type GroundArray } from '@/lib/utils/canvas/terrain/world/ground-array';
import { createLabelLayer, type LabelLayer } from '@/lib/utils/canvas/terrain/world/labels';
import { bindLift, liftOf } from '@/lib/utils/canvas/terrain/world/lift';
import { createReliefPass, type ReliefPass,reliefRes } from '@/lib/utils/canvas/terrain/world/relief-pass';
import { WORLD_FS, WORLD_FX_FS, WORLD_VS } from '@/lib/utils/canvas/terrain/world/shaders';
import { type DirtyRect, unionRects } from '@/lib/utils/terrain/mask/brush';
import { groundFromScreen } from '@/lib/utils/terrain/world/relief';
import type { TerrainScene } from '@/types/terrain';

export interface WorldDrawArgs {
    w: number;
    h: number;
    view: { x: number; y: number; zoom: number };
    scene: TerrainScene;
    maskTex: WebGLTexture[];
    maskSize: { w: number; h: number };
    time: number;
    anim: boolean;
}

export interface WorldPass {
    setTextures(textures: Map<string, TexImageSource>): void;
    /** `dirty` (mask px) limits the blur recompute; omitted or null means the whole mask. */
    markMasksDirty(dirty?: DirtyRect | null): void;
    setTone(tone: AtlasTone): void;
    settleRelief(): void;
    texture(name: string): WebGLTexture | undefined;
    fields(): WebGLTexture | undefined;
    drawBase(args: WorldDrawArgs): void;
    drawFx(args: WorldDrawArgs): void;
    bindLift(prog: Program, unit: number): void;
    groundAt(p: { x: number; y: number }): { x: number; y: number };
    dispose(): void;
}

/** Particle layers sample at px / this so a particle is never thinner than ~1.5 screen px. */
export const fxPxScale = (view: { zoom: number }, scene: TerrainScene): number =>
    Math.max(1, 1 / (1.5 * (view.zoom / refScaleOf(scene))));

const BLUR_TARGET_COUNT = 9;

/** Estimated GPU bytes of one world pass for a scene size (RGBA8 everywhere, mips = 4/3); the budget is 160 MB. */
export function worldPassBytes(size: { w: number; h: number }): number {
    const long = Math.max(size.w, size.h, 1);

    const k = PROTO_MASK_EDGE / long;

    const mask = Math.max(1, Math.round(size.w * k)) * Math.max(1, Math.round(size.h * k)) * 4;

    const relief = reliefRes(size);

    const ground = GROUND_LAYER_EDGE * GROUND_LAYER_EDGE * 4 * WORLD_GROUND_LAYERS.length * (4 / 3);

    return Math.round(ground + mask * (WORLD_MASK_COUNT + BLUR_TARGET_COUNT) + relief.w * relief.h * 4 * 2);
}

const SAMPLERS = ['uFields', 'uBiomeA', 'uBiomeB', 'uFx', 'uWater', 'uBiomeC', 'uBiomeD', 'uRelief0'] as const;

export function createWorldPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): WorldPass | null {
    const baseTones = createToneProgram(gl, WORLD_VS, WORLD_FS);

    const fxTones = createToneProgram(gl, WORLD_VS, WORLD_FX_FS);

    let baseProg: Program;

    let fxProg: Program;

    let tone: AtlasTone = 'inkarnate';

    try {
        baseProg = baseTones.get(tone);
        fxProg = fxTones.get(tone);
    } catch {
        return null;
    }

    const made = createBlurPass(gl, triVao);

    if (!made) return null;

    const blur: BlurPass = made;

    const relief: ReliefPass | null = createReliefPass(gl, triVao);

    const textures = new Map<string, WebGLTexture>();

    const ground: GroundArray = createGroundArray(gl);

    const labelLayer: LabelLayer = createLabelLayer(gl, triVao);

    const blank = createTexture(gl, { repeat: true });

    gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]));

    let targets: BlurTargets | null = null;

    let dirty = true;

    let pending: DirtyRect | null = null;

    let pendingFull = true;

    let reliefDirty = true;

    let reliefWanted = true;

    let reliefReady = false;

    let lastArgs: WorldDrawArgs | null = null;

    function setTextures(next: Map<string, TexImageSource>): void {
        ground.set(next);

        for (const [key, src] of next) {
            if ((WORLD_GROUND_LAYERS as readonly string[]).includes(key)) continue;

            let tex = textures.get(key);

            if (!tex) {
                tex = createTexture(gl, { repeat: true, mipmap: true });
                textures.set(key, tex);
            }

            uploadImage(gl, tex, src, { mipmap: true });
        }
    }

    function refresh(a: WorldDrawArgs): boolean {
        if (a.maskTex.length === 0 || a.maskSize.w < 1 || a.maskSize.h < 1) return false;

        if (dirty || !targets) {
            targets = blur.run(a.maskTex, a.maskSize, worldScaleOf(a.scene), pendingFull || !targets ? null : pending);
            dirty = false;
            pending = null;
            pendingFull = false;
        }

        lastArgs = a;
        runRelief();

        return true;
    }

    function runRelief(): void {
        if (!relief || !reliefWanted || !reliefDirty || dirty || !targets || !lastArgs) return;

        relief.run({ fields: targets, scene: lastArgs.scene, seed: lastArgs.scene.seed });
        reliefDirty = false;
        reliefWanted = false;
        reliefReady = true;
    }

    function settleRelief(): void {
        reliefWanted = reliefDirty;
        runRelief();
    }

    function markMasksDirty(rect?: DirtyRect | null): void {
        if (!rect) pendingFull = true;
        else pending = unionRects(pending, rect);

        dirty = true;
        reliefDirty = true;
    }

    function common(prog: Program, a: WorldDrawArgs): void {
        const u = prog.uniform.bind(prog);

        const rs = refScaleOf(a.scene);

        gl.viewport(0, 0, a.w, a.h);
        gl.useProgram(prog.program);
        gl.bindVertexArray(triVao);
        gl.uniform2f(u('uScene'), a.scene.size.w, a.scene.size.h);
        gl.uniform3f(u('uView'), a.view.x, a.view.y, a.view.zoom);
        gl.uniform2f(u('uOut'), a.w, a.h);
        gl.uniform2f(u('uRes'), a.scene.size.w * rs, a.scene.size.h * rs);
        gl.uniform1f(u('uStyle'), a.scene.style === 'ink' ? 1 : 0);
        gl.uniform1f(u('uTime'), a.time);
        gl.uniform1f(u('uAnim'), a.anim ? 1 : 0);
    }

    function bindFields(prog: Program, t: BlurTargets, names: readonly string[]): void {
        const all: Record<string, WebGLTexture> = {
            uFields: t.fields,
            uBiomeA: t.biomeA,
            uBiomeB: t.biomeB,
            uFx: t.fx,
            uWater: t.water,
            uBiomeC: t.biomeC,
            uBiomeD: t.biomeD,
            uFx2: t.fx2,
            uRelief0: t.relief0,
        };

        names.forEach((name, i) => {
            bindUnit(gl, i, all[name]);
            gl.uniform1i(prog.uniform(name), i);
        });
    }

    function drawBase(a: WorldDrawArgs): void {
        if (!refresh(a) || !targets) return;

        common(baseProg, a);
        bindFields(baseProg, targets, SAMPLERS);
        gl.uniform1f(baseProg.uniform('uSeed'), a.scene.seed % 97);
        gl.uniform1f(
            baseProg.uniform('uPxScale'),
            Math.max(1, (a.view.zoom * Math.max(a.scene.size.w, a.scene.size.h)) / (WORLD_REF_EDGE * worldScaleOf(a.scene))),
        );

        gl.uniform1f(baseProg.uniform('uLook'), stampLookOf(a.scene) === 'painted' ? 1 : 0);
        gl.uniform1f(baseProg.uniform('uRelief'), relief && reliefReady ? 1 : 0);
        gl.uniform1f(baseProg.uniform('uLift'), relief && reliefReady ? liftOf(a.scene) : 0);

        const seaUnit = SAMPLERS.length;

        bindUnit(gl, seaUnit, textures.get(WORLD_TEXTURES.sea) ?? blank);
        gl.uniform1i(baseProg.uniform('tSea'), seaUnit);
        ground.bind(seaUnit + 1);
        gl.uniform1i(baseProg.uniform('uGround'), seaUnit + 1);

        if (relief) {
            bindUnit(gl, seaUnit + 2, relief.height);
            gl.uniform1i(baseProg.uniform('uHeight'), seaUnit + 2);
            bindUnit(gl, seaUnit + 3, relief.shade);
            gl.uniform1i(baseProg.uniform('uShade'), seaUnit + 3);
        }

        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function drawFx(a: WorldDrawArgs): void {
        if (!refresh(a) || !targets) return;

        common(fxProg, a);
        bindFields(fxProg, targets, ['uFx', 'uFx2', 'uFields', 'uBiomeA', 'uBiomeC', 'uBiomeD']);
        gl.uniform1f(fxProg.uniform('uLook'), stampLookOf(a.scene) === 'painted' ? 1 : 0);
        gl.uniform1f(fxProg.uniform('uFxPx'), fxPxScale(a.view, a.scene));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
        labelLayer.draw(a);
    }

    function bindLiftTo(prog: Program, unit: number): void {
        if (lastArgs) bindLift(gl, prog, unit, lastArgs.scene, relief && reliefReady ? relief.height : null);
    }

    function groundAt(p: { x: number; y: number }): { x: number; y: number } {
        if (!relief || !reliefReady || !lastArgs || liftOf(lastArgs.scene) === 0) return p;

        return groundFromScreen(relief.readHeight(), lastArgs.scene.size, p);
    }

    function dispose(): void {
        textures.forEach((t) => gl.deleteTexture(t));
        textures.clear();
        gl.deleteTexture(blank);
        ground.dispose();
        labelLayer.dispose();
        blur.dispose();
        relief?.dispose();
        baseTones.dispose();
        fxTones.dispose();
    }

    function setTone(next: AtlasTone): void {
        if (next === tone) return;

        try {
            const base = baseTones.get(next);

            fxProg = fxTones.get(next);
            baseProg = base;
        } catch (e) {
            console.error('terrain: world tone program failed, keeping the previous one', e);

            return;
        }

        relief?.setTone(next);
        tone = next;
        markMasksDirty();
    }

    return { setTextures, texture: (name) => textures.get(name), fields: () => targets?.fields, markMasksDirty, setTone, settleRelief, drawBase, drawFx, bindLift: bindLiftTo, groundAt, dispose };
}
