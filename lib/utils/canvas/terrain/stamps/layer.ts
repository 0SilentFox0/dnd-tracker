import { bindUnit, createTexture, patchImage, patchRows, type Program, reserveImage, uploadImage } from '@/lib/utils/canvas/gl';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { type AtlasChange, type AtlasSheet, drawSheet, drawSheetInParts } from '@/lib/utils/canvas/terrain/stamps/atlas';
import { type AutoColumns, NO_AUTO_STAMPS } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import { buildStampBatch, createStampCache } from '@/lib/utils/canvas/terrain/stamps/batch';
import { drawStampPass } from '@/lib/utils/canvas/terrain/stamps/draw';
import type { StampProgram } from '@/lib/utils/canvas/terrain/stamps/program';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/scatter/ground-sample';
import { isWorldSprite, makeWorldSprites } from '@/lib/utils/canvas/terrain/world/scatter/sprites';
import { inSlices } from '@/lib/utils/common/async/in-slices';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

const ATLAS_UNIT = 2;

const ATLAS_TEXTURE = { premultiply: true, mipmap: true } as const;

/** What the drawing of the stamps takes from the scene besides the stamps. */
const lookKeyOf = (scene: TerrainScene) =>
    [scene.mode, scene.style, scene.stampLook, scene.atlasTone, scene.size.w, scene.size.h, scene.battle?.cols].join();

export interface StampLayer {
    set(stamps: TerrainStamp[], images: Map<string, TexImageSource>, auto?: AutoColumns): void;
    setAuto(auto: AutoColumns): void;
    /** The next batch goes without the automatic stamps; the one on screen stays. */
    dropAuto(): void;
    /** The next batch packs its pictures from scratch: a bake does not depend on what was edited before it. */
    renew(): void;
    /** Builds the batch when something changed; `ground` tints the stamps of a world. */
    flush(scene: TerrainScene, ground: GroundSampler): void;
    /** The same for a picture nobody sees yet: the page goes on between the parts of a new sheet. */
    flushInSlices(scene: TerrainScene, ground: GroundSampler): Promise<void>;
    draw(frame: TerrainFrame, bindLift?: (prog: Program) => void): void;
    dispose(): void;
}

/** The drawn trees and mountains of a schematic world, made when a stamp asks for them: a painted world has none. */
function createSpriteStore(onReplaced: () => void): (scene: TerrainScene, auto: AutoColumns) => Iterable<[string, TexImageSource]> {
    let sprites: Map<string, TexImageSource> | null = null;

    let madeFor = '';

    return ({ style, seed }, auto) => {
        const key = `${style}:${seed}`;

        if (key !== madeFor) {
            madeFor = key;
            sprites = null;
            // new sprites have the names of the old ones, and the place of a picture in the sheet shows in its pixels: no map depends on the one before
            onReplaced();
        }

        if (!sprites && auto.names.some(isWorldSprite)) sprites = makeWorldSprites(style, seed);

        return sprites ?? [];
    };
}

function* uploadInParts(gl: WebGL2RenderingContext, target: WebGLTexture, sheet: AtlasSheet): Generator<void, void> {
    reserveImage(gl, target, sheet);

    for (const part of drawSheetInParts(sheet)) {
        patchRows(gl, target, part, { premultiply: true });
        yield;
    }

    patchImage(gl, target, [], ATLAS_TEXTURE);
}

/** The stamps in one atlas and one instanced draw; the program stays with the caller. */
export function createStampLayer(gl: WebGL2RenderingContext, program: StampProgram): StampLayer {
    let atlas: WebGLTexture | null = null;

    let count = 0;

    let dirty = false;

    /** The scene was given anew with the same stamps: they are built again only if it looks different. */
    let unsure = false;

    let builtFor = '';

    let imageCount = 0;

    const cache = createStampCache();

    let stamps: TerrainStamp[] = [];

    let images = new Map<string, TexImageSource>();

    let auto = NO_AUTO_STAMPS;

    const spritesOf = createSpriteStore(() => cache.atlas.reset());

    function setAuto(next: AutoColumns): void {
        auto = next;
        dirty = true;
    }

    /** Built lazily, so the stamps of a load and the settle that follows it cost one atlas; null when nothing changed. */
    function build(scene: TerrainScene, ground: GroundSampler): { atlas: WebGLTexture; change: AtlasChange; data: Float32Array } | null {
        const look = lookKeyOf(scene);

        if (!dirty && !(unsure && look !== builtFor)) return null;

        // symbols take their look from the ground: they come with it, not before in other colours
        if (scene.mode === 'world' && !ground.ready) return null;

        dirty = false;
        unsure = false;
        builtFor = look;

        const batch =
            scene.mode === 'world'
                ? buildStampBatch(scene, stamps, new Map([...images, ...spritesOf(scene, auto)]), auto, ground, cache)
                : buildStampBatch(scene, stamps, images, NO_AUTO_STAMPS, {}, cache);

        count = batch.count;

        if (!atlas) {
            atlas = createTexture(gl, { mipmap: true });
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
        }

        return { atlas, change: batch.change, data: batch.data };
    }

    return {
        set(nextStamps, nextImages, nextAuto = auto) {
            if (nextStamps === stamps && nextImages === images && nextImages.size === imageCount && nextAuto === auto) {
                unsure = true;

                return;
            }

            stamps = nextStamps;
            images = nextImages;
            imageCount = nextImages.size;
            setAuto(nextAuto);
        },
        setAuto,
        dropAuto() {
            auto = NO_AUTO_STAMPS;
        },
        renew() {
            cache.atlas.reset();
            dirty = true;
        },
        flush(scene, ground) {
            const next = build(scene, ground);

            if (!next) return;

            const { whole, added } = next.change;

            if (whole) uploadImage(gl, next.atlas, drawSheet(whole), ATLAS_TEXTURE);
            else if (added.length > 0) patchImage(gl, next.atlas, added, ATLAS_TEXTURE);

            program.upload(next.data);
        },
        async flushInSlices(scene, ground) {
            const next = build(scene, ground);

            if (!next) return;

            const { whole, added } = next.change;

            if (whole) await inSlices(uploadInParts(gl, next.atlas, whole));
            else if (added.length > 0) patchImage(gl, next.atlas, added, ATLAS_TEXTURE);

            program.upload(next.data);
        },
        draw({ scene, view, w, h }, bindLift) {
            if (count === 0 || !atlas) return;

            gl.bindVertexArray(program.vao);
            bindUnit(gl, ATLAS_UNIT, atlas);
            drawStampPass(gl, program.prog(), { scene, view, w, h, count, bindLift });
        },
        dispose() {
            if (atlas) gl.deleteTexture(atlas);
        },
    };
}
