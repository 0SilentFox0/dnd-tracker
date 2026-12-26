import {
    atlasToneOf,
    BAKE_TIME,
    stampLookOf,
    WORLD_REF_EDGE,
    worldScaleOf,
} from '@/lib/constants/terrain/world-channels';
import {
    createFullscreenTriangle,
    createProgram,
    getGl2,
    type Program,
} from '@/lib/utils/canvas/gl';
import { createMaskTextures } from '@/lib/utils/canvas/terrain/mask-upload';
import {
    createMaterialPass,
    type MaterialPass,
} from '@/lib/utils/canvas/terrain/material-pass';
import { onChange } from '@/lib/utils/canvas/terrain/on-change';
import {
    createPathLayer,
    PATH_FS,
    PATH_VS,
    type PathLayer,
} from '@/lib/utils/canvas/terrain/path-strokes';
import { createProgramWarmer } from '@/lib/utils/canvas/terrain/programs';
import { readFramePixels } from '@/lib/utils/canvas/terrain/read-pixels';
import type {
    ReadOptions,
    TerrainFrame,
    TerrainRenderer,
    TerrainView,
} from '@/lib/utils/canvas/terrain/renderer-types';
import { createLocationSync } from '@/lib/utils/canvas/terrain/settlement/location-sync';
import {
    FULLSCREEN_VS,
    LAYER_FS,
    STAMP_FS,
    STAMP_VS,
} from '@/lib/utils/canvas/terrain/shaders';
import {
    createStampLayer,
    type StampLayer,
} from '@/lib/utils/canvas/terrain/stamp-layer';
import {
    createStampProgram,
    type StampProgram,
} from '@/lib/utils/canvas/terrain/stamp-program';
import {
    createWorldLayers,
    type WorldLayers,
} from '@/lib/utils/canvas/terrain/world/world-layers';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainWorker } from '@/lib/workers/terrain-client';
import type { AtlasTone, MaterialId, TerrainScene } from '@/types/terrain';

export type { TerrainRenderer };

function beginFrame(gl: WebGL2RenderingContext, w: number, h: number): void {
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

/** Null when one of them does not compile. */
function createPrograms(
    gl: WebGL2RenderingContext
): { layer: Program; stamp: StampProgram; path: Program } | null {
    try {
        return {
            layer: createProgram(gl, FULLSCREEN_VS, LAYER_FS),
            stamp: createStampProgram(gl),
            path: createProgram(gl, PATH_VS, PATH_FS),
        };
    } catch {
        return null;
    }
}

interface Layers {
    world: WorldLayers;
    materials: MaterialPass;
    paths: PathLayer;
    stamps: StampLayer;
}

/** A world or a battle map, from the ground up. */
function drawLayers(
    gl: WebGL2RenderingContext,
    { world, materials, paths, stamps }: Layers,
    frame: TerrainFrame
): void {
    const { w, h, view } = frame;

    const lifted = frame.scene.mode === 'world';

    beginFrame(gl, w, h);

    if (lifted) {
        world.drawGround(frame);
        world.drawRivers(frame);
    } else materials.draw(frame);

    paths.draw(view, w, h);

    if (lifted) world.drawRoads(frame);

    stamps.draw(frame, lifted ? world.bindLift : undefined);

    if (lifted) world.drawFx(frame);

    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
}

/** Alpha only: what of `material` is seen on a battle map; what stands on the ground hides it like the materials above it. */
function drawBody(
    gl: WebGL2RenderingContext,
    { materials, paths, stamps }: Layers,
    frame: TerrainFrame,
    material: MaterialId
): void {
    beginFrame(gl, frame.w, frame.h);
    materials.drawBody(frame, material);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    paths.draw(frame.view, frame.w, frame.h);
    stamps.draw(frame);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
}

/** `worker` runs the auto-stamp scatter and the water; it stays with the caller. */
export function createTerrainRenderer(
    canvas: HTMLCanvasElement,
    worker: TerrainWorker
): TerrainRenderer | null {
    const ctx0 = getGl2(canvas);

    if (!ctx0) return null;

    const gl: WebGL2RenderingContext = ctx0;

    const programs = createPrograms(gl);

    if (!programs) return null;

    const { layer: layerProg, stamp: stampProgram, path: pathProg } = programs;

    const triangle = createFullscreenTriangle(gl, layerProg);

    const pathLayer = createPathLayer(gl, pathProg);

    const setPaths = onChange(
        (
            paths: TerrainScene['paths'],
            style: TerrainScene['style'],
            world: boolean,
            unit: number,
            rivers: boolean
        ) => pathLayer.set(paths, style, { world, unit, rivers })
    );

    const materials = createMaterialPass(gl, triangle.vao, layerProg);

    const masks = createMaskTextures(gl);

    const stamps = createStampLayer(gl, stampProgram);

    const location = createLocationSync(gl, triangle.vao, worker);

    const world = createWorldLayers(gl, triangle.vao, worker, stamps);

    let scene: TerrainScene | null = null;

    let tone: AtlasTone = 'inkarnate';

    function setScene(
        next: TerrainScene,
        textures: Map<string, TexImageSource>
    ): void {
        scene = next;

        const nextTone = atlasToneOf(next);

        if (nextTone !== tone) {
            tone = nextTone;
            stampProgram.setTone(tone);
        }

        if (next.mode === 'location') return location.setScene(next, textures);

        const unit =
            Math.max(next.size.w, next.size.h) /
            WORLD_REF_EDGE /
            worldScaleOf(next);

        const seaRivers =
            next.mode === 'world' &&
            next.style === 'color' &&
            stampLookOf(next) === 'painted';

        setPaths(
            next.paths,
            next.style,
            next.mode === 'world',
            unit,
            !seaRivers
        );

        if (next.mode === 'world')
            world.setScene(next, textures, { tone, unit, seaRivers });
        else materials.setScene(next, textures);
    }

    function uploadMasks(
        set: MaskSet,
        dirty?: DirtyRect | null,
        only?: readonly number[] | null
    ): void {
        if (scene?.mode === 'location')
            return location.uploadMasks(set, dirty, only);

        world.touchMasks(set, dirty, only);
        masks.queue(set, dirty, only);
    }

    function render(
        w: number,
        h: number,
        view: TerrainView,
        time: number,
        anim: boolean,
        bake?: Pick<ReadOptions, 'topAlpha' | 'body'>
    ): void {
        if (scene?.mode === 'location')
            return void (bake
                ? location.bake({ w, h, time }, !!bake.topAlpha)
                : location.draw(w, h, view, time));

        masks.flush();

        if (!scene) return;

        stamps.flush(scene, world.ground);

        if (scene.mode === 'world' && !world.ready) return;

        const layers = { world, materials, paths: pathLayer, stamps };

        const frame = {
            w,
            h,
            view,
            scene,
            maskTex: masks.list,
            maskSize: masks.size,
            time,
            anim,
        };

        if (bake?.body) drawBody(gl, layers, frame, bake.body);
        else drawLayers(gl, layers, frame);
    }

    function settle(): void {
        if (scene?.mode === 'location') location.settle();
        else if (scene?.mode === 'world') world.scatter.settle();
    }

    function settleAsync(onReady: () => void): Promise<void> {
        if (scene?.mode === 'world') return world.scatter.settleAsync(onReady);

        settle();
        onReady();

        return scene?.mode === 'location'
            ? location.ready()
            : Promise.resolve();
    }

    async function prepareBake(set: MaskSet): Promise<void> {
        stamps.renew();

        if (scene?.mode === 'location') {
            if (!location.hasMasks(set)) location.uploadMasks(set);

            location.settle();

            return location.ready();
        }

        if (scene?.mode !== 'world' || masks.current !== set) uploadMasks(set);
        else {
            masks.queue(set);
            world.renewMasks();
        }

        if (scene?.mode === 'world') await world.scatter.renew();
        else settle();
    }

    function readPixels(
        w: number,
        h: number,
        {
            anim = false,
            time = BAKE_TIME,
            topAlpha = true,
            body,
        }: ReadOptions = {}
    ): ImageData {
        if (!scene) throw new Error('terrain: readPixels before setScene');

        const current = scene;

        const pixels = readFramePixels(gl, w, h, () =>
            render(w, h, { x: 0, y: 0, zoom: w / current.size.w }, time, anim, {
                topAlpha,
                body,
            })
        );

        // programs of a lost or disposed renderer are invalid for good, even when the canvas has a new context
        if (!gl.isProgram(layerProg.program))
            throw new Error('terrain: the renderer lost its context');

        return pixels;
    }

    function dispose(): void {
        for (const part of [
            world,
            materials,
            masks,
            stamps,
            location,
            triangle,
        ])
            part.dispose();
        gl.deleteProgram(layerProg.program);
        stampProgram.dispose();
        pathLayer.dispose();
    }

    return {
        warm: createProgramWarmer(gl, [[STAMP_VS, STAMP_FS]]),
        setScene,
        setSettlementLabels: location.setLabels,
        uploadMasks,
        hasMasks: (set) =>
            scene?.mode === 'location'
                ? location.hasMasks(set)
                : masks.current === set,
        setStamps(next, images, auto) {
            if (scene) stamps.set(next, images, auto);
        },
        draw(view, time = BAKE_TIME) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            render(canvas.width, canvas.height, view, time, true);
        },
        settle,
        settleAsync,
        painted: () =>
            scene?.mode === 'location' ? location.painted() : Promise.resolve(),
        prepareStamps: () =>
            scene?.mode === 'world'
                ? stamps.flushInSlices(scene, world.ground)
                : Promise.resolve(),
        prepareBake,
        get animated() {
            return scene?.mode === 'world' || location.animated;
        },
        get lost() {
            return gl.isContextLost();
        },
        readPixels,
        settlementBake: location.baked,
        groundPoint: world.groundAt,
        dispose,
    };
}
