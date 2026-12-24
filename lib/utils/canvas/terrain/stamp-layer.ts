import { bindUnit, createTexture, patchImage, type Program, uploadImage } from '@/lib/utils/canvas/gl';
import { type AutoColumns, NO_AUTO_STAMPS } from '@/lib/utils/canvas/terrain/auto-columns';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { buildStampBatch, createStampCache } from '@/lib/utils/canvas/terrain/stamp-batch';
import { drawStampPass } from '@/lib/utils/canvas/terrain/stamp-draw';
import type { StampProgram } from '@/lib/utils/canvas/terrain/stamp-program';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { isWorldSprite, makeWorldSprites } from '@/lib/utils/canvas/terrain/world/sprites';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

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
    draw(frame: TerrainFrame, bindLift?: (prog: Program) => void): void;
    dispose(): void;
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

    /** Null until a stamp asks for them: a painted world has none. */
    let sprites: Map<string, TexImageSource> | null = null;

    let spritesKey = '';

    function setAuto(next: AutoColumns): void {
        auto = next;
        dirty = true;
    }

    /** The drawn trees and mountains of a schematic world. */
    function spritesOf({ style, seed }: TerrainScene): Iterable<[string, TexImageSource]> {
        const key = `${style}:${seed}`;

        if (key !== spritesKey) {
            spritesKey = key;
            sprites = null;
            // new sprites have the names of the old ones, and the place of a picture in the sheet shows in its pixels: no map depends on the one before
            cache.atlas.reset();
        }

        if (!sprites && auto.names.some(isWorldSprite)) sprites = makeWorldSprites(style, seed);

        return sprites ?? [];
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
        // Built lazily so a load's stamps and the settle that follows it cost one atlas.
        flush(scene, ground) {
            const look = lookKeyOf(scene);

            if (!dirty && !(unsure && look !== builtFor)) return;

            // symbols take their look from the ground: they come with it, not before in other colours
            if (scene.mode === 'world' && !ground.ready) return;

            dirty = false;
            unsure = false;
            builtFor = look;

            const batch =
                scene.mode === 'world'
                    ? buildStampBatch(scene, stamps, new Map([...images, ...spritesOf(scene)]), auto, ground, cache)
                    : buildStampBatch(scene, stamps, images, NO_AUTO_STAMPS, {}, cache);

            count = batch.count;

            if (!atlas) {
                atlas = createTexture(gl, { mipmap: true });
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
            }

            const { whole, added } = batch.change;

            if (whole) uploadImage(gl, atlas, whole, ATLAS_TEXTURE);
            else if (added.length > 0) patchImage(gl, atlas, added, ATLAS_TEXTURE);

            program.upload(batch.data);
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
