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
import { bindUnit, type Program } from '@/lib/utils/canvas/gl';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { createToneSet, type ToneSet } from '@/lib/utils/canvas/terrain/stamps/tone-program';
import { createTextureMap } from '@/lib/utils/canvas/terrain/texture-map';
import type { BlurTargets } from '@/lib/utils/canvas/terrain/world/blur-pass';
import { createWorldFields, type WorldFields } from '@/lib/utils/canvas/terrain/world/fields';
import { WORLD_FS, WORLD_FX_FS, WORLD_VS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import { createGroundArray } from '@/lib/utils/canvas/terrain/world/ground-array';
import { createLabelLayer } from '@/lib/utils/canvas/terrain/world/labels';
import { bindLift, liftOf } from '@/lib/utils/canvas/terrain/world/lift';
import { reliefRes } from '@/lib/utils/canvas/terrain/world/relief-pass';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { TerrainScene } from '@/types/maps/terrain';

export interface WorldPass {
    setTextures(textures: Map<string, TexImageSource>): void;
    /** `dirty` (mask px) limits the blur recompute; omitted or null means the whole mask. */
    markMasksDirty(dirty?: DirtyRect | null): void;
    setTone(tone: AtlasTone): void;
    settleRelief(): void;
    texture(name: string): WebGLTexture | undefined;
    fields(): WebGLTexture | undefined;
    drawBase(args: TerrainFrame): void;
    drawFx(args: TerrainFrame): void;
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

const FIELD_OF = {
    uFields: 'fields',
    uBiomeA: 'biomeA',
    uBiomeB: 'biomeB',
    uFx: 'fx',
    uWater: 'water',
    uBiomeC: 'biomeC',
    uBiomeD: 'biomeD',
    uFx2: 'fx2',
    uRelief0: 'relief0',
} as const satisfies Record<string, keyof BlurTargets>;

type FieldUniform = keyof typeof FIELD_OF;

const BASE_FIELDS: readonly FieldUniform[] = ['uFields', 'uBiomeA', 'uBiomeB', 'uFx', 'uWater', 'uBiomeC', 'uBiomeD', 'uRelief0'];

const FX_FIELDS: readonly FieldUniform[] = ['uFx', 'uFx2', 'uFields', 'uBiomeA', 'uBiomeC', 'uBiomeD'];

const SEA_UNIT = BASE_FIELDS.length;

function setFrameUniforms(gl: WebGL2RenderingContext, prog: Program, a: TerrainFrame): void {
    const rs = refScaleOf(a.scene);

    gl.uniform2f(prog.uniform('uScene'), a.scene.size.w, a.scene.size.h);
    gl.uniform3f(prog.uniform('uView'), a.view.x, a.view.y, a.view.zoom);
    gl.uniform2f(prog.uniform('uOut'), a.w, a.h);
    gl.uniform2f(prog.uniform('uRes'), a.scene.size.w * rs, a.scene.size.h * rs);
    gl.uniform1f(prog.uniform('uStyle'), a.scene.style === 'ink' ? 1 : 0);
    gl.uniform1f(prog.uniform('uTime'), a.time);
    gl.uniform1f(prog.uniform('uAnim'), a.anim ? 1 : 0);
}

export function createWorldPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): WorldPass | null {
    let programs: ToneSet<'base' | 'fx'>;

    try {
        programs = createToneSet(gl, 'world', WORLD_VS, { base: WORLD_FS, fx: WORLD_FX_FS });
    } catch {
        return null;
    }

    const made = createWorldFields(gl, triVao);

    if (!made) return null;

    const fields: WorldFields = made;

    const ground = createGroundArray(gl);

    const labelLayer = createLabelLayer(gl, triVao);

    const textures = createTextureMap(gl);

    function begin(prog: Program, a: TerrainFrame, blurred: BlurTargets, names: readonly FieldUniform[]): void {
        gl.viewport(0, 0, a.w, a.h);
        gl.useProgram(prog.program);
        gl.bindVertexArray(triVao);
        setFrameUniforms(gl, prog, a);
        names.forEach((name, i) => {
            bindUnit(gl, i, blurred[FIELD_OF[name]]);
            gl.uniform1i(prog.uniform(name), i);
        });
    }

    function end(): void {
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE0);
    }

    function drawBase(a: TerrainFrame): void {
        const blurred = fields.refresh(a);

        if (!blurred) return;

        const prog = programs.current.base;

        const { relief } = fields;

        begin(prog, a, blurred, BASE_FIELDS);
        gl.uniform1f(prog.uniform('uSeed'), a.scene.seed % 97);
        gl.uniform1f(
            prog.uniform('uPxScale'),
            Math.max(1, (a.view.zoom * Math.max(a.scene.size.w, a.scene.size.h)) / (WORLD_REF_EDGE * worldScaleOf(a.scene))),
        );
        gl.uniform1f(prog.uniform('uLook'), stampLookOf(a.scene) === 'painted' ? 1 : 0);
        gl.uniform1f(prog.uniform('uRelief'), relief?.ready ? 1 : 0);
        gl.uniform1f(prog.uniform('uLift'), relief?.ready ? liftOf(a.scene) : 0);
        bindUnit(gl, SEA_UNIT, textures.get(WORLD_TEXTURES.sea) ?? textures.blank);
        gl.uniform1i(prog.uniform('tSea'), SEA_UNIT);
        ground.bind(SEA_UNIT + 1);
        gl.uniform1i(prog.uniform('uGround'), SEA_UNIT + 1);

        if (relief) {
            bindUnit(gl, SEA_UNIT + 2, relief.height);
            gl.uniform1i(prog.uniform('uHeight'), SEA_UNIT + 2);
            bindUnit(gl, SEA_UNIT + 3, relief.shade);
            gl.uniform1i(prog.uniform('uShade'), SEA_UNIT + 3);
        }

        end();
    }

    function drawFx(a: TerrainFrame): void {
        const blurred = fields.refresh(a);

        if (!blurred) return;

        const prog = programs.current.fx;

        begin(prog, a, blurred, FX_FIELDS);
        gl.uniform1f(prog.uniform('uLook'), stampLookOf(a.scene) === 'painted' ? 1 : 0);
        gl.uniform1f(prog.uniform('uFxPx'), fxPxScale(a.view, a.scene));
        end();
        labelLayer.draw(a);
    }

    return {
        setTextures(next) {
            ground.set(next);
            textures.upload([...next].filter(([key]) => !(WORLD_GROUND_LAYERS as readonly string[]).includes(key)));
        },
        texture: (name) => textures.get(name),
        fields: () => fields.blurred?.fields,
        markMasksDirty: fields.markDirty,
        setTone(tone) {
            if (!programs.setTone(tone)) return;

            fields.setTone(tone);
            fields.markDirty();
        },
        settleRelief: fields.settleRelief,
        drawBase,
        drawFx,
        bindLift(prog, unit) {
            if (fields.scene) bindLift(gl, prog, unit, fields.scene, fields.relief?.ready ? fields.relief.height : null);
        },
        groundAt: fields.groundAt,
        dispose() {
            textures.dispose();
            ground.dispose();
            labelLayer.dispose();
            fields.dispose();
            programs.dispose();
        },
    };
}
