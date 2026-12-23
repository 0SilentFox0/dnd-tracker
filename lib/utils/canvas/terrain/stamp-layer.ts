import { bindUnit, createTexture, type Program, uploadImage } from '@/lib/utils/canvas/terrain/gl';
import type { TerrainFrame } from '@/lib/utils/canvas/terrain/renderer-types';
import { type AutoStampEntry, buildStampBatch } from '@/lib/utils/canvas/terrain/stamp-batch';
import { drawStampPass } from '@/lib/utils/canvas/terrain/stamp-draw';
import type { StampProgram } from '@/lib/utils/canvas/terrain/stamp-program';
import type { GroundSampler } from '@/lib/utils/canvas/terrain/world/ground-sample';
import { makeWorldSprites } from '@/lib/utils/canvas/terrain/world/sprites';
import type { TerrainScene, TerrainStamp } from '@/types/terrain';

const ATLAS_UNIT = 2;

export interface StampLayer {
    set(stamps: TerrainStamp[], images: Map<string, TexImageSource>, auto?: AutoStampEntry[]): void;
    setAuto(auto: AutoStampEntry[]): void;
    /** The next batch goes without the automatic stamps; the one on screen stays. */
    dropAuto(): void;
    /** Drawings of the automatic stamps of a world. */
    setSprites(scene: TerrainScene): void;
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

    let stamps: TerrainStamp[] = [];

    let images = new Map<string, TexImageSource>();

    let auto: AutoStampEntry[] = [];

    let sprites = new Map<string, TexImageSource>();

    let spritesKey = '';

    function setAuto(next: AutoStampEntry[]): void {
        auto = next;
        dirty = true;
    }

    return {
        set(nextStamps, nextImages, nextAuto = auto) {
            stamps = nextStamps;
            images = nextImages;
            setAuto(nextAuto);
        },
        setAuto,
        dropAuto() {
            auto = [];
        },
        setSprites({ style, seed }) {
            const key = `${style}:${seed}`;

            if (key === spritesKey) return;

            spritesKey = key;
            sprites = makeWorldSprites(style, seed);
        },
        // Built lazily so a load's stamps and the settle that follows it cost one atlas.
        flush(scene, ground) {
            if (!dirty) return;

            dirty = false;

            const batch =
                scene.mode === 'world'
                    ? buildStampBatch(scene, stamps, new Map([...images, ...sprites]), auto, ground)
                    : buildStampBatch(scene, stamps, images);

            count = batch.count;

            if (!atlas) {
                atlas = createTexture(gl, { mipmap: true });
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
            }

            if (count > 0) uploadImage(gl, atlas, batch.atlas, { premultiply: true, mipmap: true });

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
