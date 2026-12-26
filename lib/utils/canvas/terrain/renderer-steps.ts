import { BAKE_TIME } from '@/lib/constants/terrain/world-channels';
import type { createMaskTextures } from '@/lib/utils/canvas/terrain/mask-upload';
import { readFramePixels } from '@/lib/utils/canvas/terrain/read-pixels';
import type {
    ReadOptions,
    TerrainView,
} from '@/lib/utils/canvas/terrain/renderer-types';
import type { createLocationSync } from '@/lib/utils/canvas/terrain/settlement/render/location-sync';
import type { StampLayer } from '@/lib/utils/canvas/terrain/stamps/layer';
import type { WorldLayers } from '@/lib/utils/canvas/terrain/world/world-layers';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

interface StepsContext {
    gl: WebGL2RenderingContext;
    scene: () => TerrainScene | null;
    /** Tells whether the renderer still has its context */
    program: WebGLProgram;
    masks: ReturnType<typeof createMaskTextures>;
    stamps: StampLayer;
    location: ReturnType<typeof createLocationSync>;
    world: WorldLayers;
    uploadMasks: (set: MaskSet) => void;
    render: (
        w: number,
        h: number,
        view: TerrainView,
        time: number,
        anim: boolean,
        bake?: Pick<ReadOptions, 'topAlpha' | 'body'>
    ) => void;
}

/** What waits for the worker or the GPU: settling, preparing a bake and reading pixels back. */
export function createBakeSteps({
    gl,
    scene,
    program,
    masks,
    stamps,
    location,
    world,
    uploadMasks,
    render,
}: StepsContext) {
    function settle(): void {
        const mode = scene()?.mode;

        if (mode === 'location') location.settle();
        else if (mode === 'world') world.scatter.settle();
    }

    function settleAsync(onReady: () => void): Promise<void> {
        if (scene()?.mode === 'world')
            return world.scatter.settleAsync(onReady);

        settle();
        onReady();

        return scene()?.mode === 'location'
            ? location.ready()
            : Promise.resolve();
    }

    async function prepareBake(set: MaskSet): Promise<void> {
        stamps.renew();

        if (scene()?.mode === 'location') {
            if (!location.hasMasks(set)) location.uploadMasks(set);

            location.settle();

            return location.ready();
        }

        if (scene()?.mode !== 'world' || masks.current !== set)
            uploadMasks(set);
        else {
            masks.queue(set);
            world.renewMasks();
        }

        if (scene()?.mode === 'world') await world.scatter.renew();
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
        const current = scene();

        if (!current) throw new Error('terrain: readPixels before setScene');

        const pixels = readFramePixels(gl, w, h, () =>
            render(w, h, { x: 0, y: 0, zoom: w / current.size.w }, time, anim, {
                topAlpha,
                body,
            })
        );

        // programs of a lost or disposed renderer are invalid for good, even when the canvas has a new context
        if (!gl.isProgram(program))
            throw new Error('terrain: the renderer lost its context');

        return pixels;
    }

    return { settle, settleAsync, prepareBake, readPixels };
}
