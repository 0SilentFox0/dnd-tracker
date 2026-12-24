import { WORLD_TEXTURES } from '@/lib/constants/terrain/world-channels';
import type { Program } from '@/lib/utils/canvas/gl';
import { onChange } from '@/lib/utils/canvas/terrain/on-change';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import type { StampLayer } from '@/lib/utils/canvas/terrain/stamp-layer';
import { type AutoScatter, createAutoScatter } from '@/lib/utils/canvas/terrain/world/auto-scatter';
import { createGroundSampler, type GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { createWorldPass, type WorldPass } from '@/lib/utils/canvas/terrain/world/pass';
import { createRiverLayer, type RiverLayer } from '@/lib/utils/canvas/terrain/world/river-layer';
import { createRoadLayer, type RoadLayer } from '@/lib/utils/canvas/terrain/world/roads';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { AtlasTone, TerrainPath, TerrainScene } from '@/types/terrain';

const LIFT_UNIT = 5;

const NO_PATHS: readonly TerrainPath[] = [];

export interface WorldSceneLook {
    tone: AtlasTone;
    /** Scene units per reference px. */
    unit: number;
    /** Rivers drawn as an arm of the sea instead of plain strokes. */
    seaRivers: boolean;
}

export interface WorldLayers {
    readonly ready: boolean;
    /** The automatic stamps; their entries go to the stamp layer. */
    readonly scatter: AutoScatter;
    readonly ground: GroundSampler;
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>, look: WorldSceneLook): void;
    touchMasks(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    /** The pass derives everything from the masks again. */
    renewMasks(): void;
    drawGround(frame: TerrainFrame): void;
    drawRivers(frame: TerrainFrame): void;
    drawRoads(frame: TerrainFrame): void;
    drawFx(frame: TerrainFrame): void;
    bindLift(prog: Program): void;
    groundAt(p: { x: number; y: number }): { x: number; y: number };
    dispose(): void;
}

/** What only a world scene has: the ground, the sea rivers, the roads, the weather and the automatic stamps. */
export function createWorldLayers(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, worker: TerrainWorker, stamps: StampLayer): WorldLayers {
    let pass: WorldPass | null = null;

    let rivers: RiverLayer | null = null;

    let roads: RoadLayer | null = null;

    let scene: TerrainScene | null = null;

    let masks: MaskSet | null = null;

    const ground = createGroundSampler(() => scene, () => masks);

    const scatter = createAutoScatter(worker, {
        settled() {
            ground.reset();
            pass?.settleRelief();
        },
        stamps: stamps.setAuto,
    });

    const setRivers = onChange((paths: readonly TerrainPath[], unit: number) => rivers?.set(paths, unit));

    const setRoads = onChange((paths: readonly TerrainPath[], unit: number) => roads?.set(paths, unit));

    const bindLift = (prog: Program) => pass?.bindLift(prog, LIFT_UNIT);

    return {
        get ready() {
            return !!pass;
        },
        scatter,
        ground,
        setScene(next, textures, { tone, unit, seaRivers }) {
            scene = next;
            rivers ??= createRiverLayer(gl);
            rivers?.setTone(tone);
            setRivers(seaRivers ? next.paths : NO_PATHS, unit);
            roads ??= createRoadLayer(gl);
            setRoads(next.style === 'ink' ? NO_PATHS : next.paths, unit);
            pass ??= createWorldPass(gl, triVao);

            if (!pass) throw new Error('terrain: world pass unavailable');

            pass.setTone(tone);
            pass.setTextures(textures);

            if (scatter.setScene(next)) {
                stamps.dropAuto();
                pass.markMasksDirty();
            }

            stamps.setSprites(next);
        },
        touchMasks(set, dirty, only) {
            const resized = set.w !== masks?.w || set.h !== masks.h;

            pass?.markMasksDirty(resized ? null : dirty);
            masks = set;
            scatter.touch(set, dirty, only);
        },
        renewMasks: () => pass?.markMasksDirty(),
        drawGround: (frame) => pass?.drawBase(frame),
        drawRivers({ view, w, h, scene, time, anim }) {
            if (!pass) return;

            rivers?.draw({ view, w, h, sea: pass.texture(WORLD_TEXTURES.sea), fields: pass.fields(), scene: scene.size, seed: scene.seed % 97, time, anim, bindLift });
        },
        drawRoads({ view, w, h, scene }) {
            if (!pass) return;

            roads?.draw({ view, w, h, texture: pass.texture(WORLD_TEXTURES.road), seed: scene.seed % 97, bindLift });
        },
        drawFx: (frame) => pass?.drawFx(frame),
        bindLift,
        groundAt: (p) => pass?.groundAt(p) ?? p,
        dispose() {
            scatter.dispose();
            pass?.dispose();
            roads?.dispose();
            rivers?.dispose();
        },
    };
}
