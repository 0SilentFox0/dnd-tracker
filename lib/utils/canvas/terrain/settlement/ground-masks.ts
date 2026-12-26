import { getMaterial, TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import { createCanvas as defaultCanvas } from '@/lib/utils/canvas/create-canvas';
import { fillMaterial } from '@/lib/utils/canvas/terrain/preview/material-fill';
import { type Coverage, createCoverage } from '@/lib/utils/canvas/terrain/settlement/render/coverage';
import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import { type Box, patMatrix } from '@/lib/utils/canvas/terrain/settlement/style';
import { asCanvas } from '@/lib/utils/canvas/terrain/settlement/textures';
import type { PaintedWater } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { smoothstep } from '@/lib/utils/common/geometry/easing';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { groundMaterial, isCutOut } from '@/lib/utils/terrain/settlement/ground-materials';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { TerrainScene, TerrainStyle } from '@/types/maps/terrain';

const TEXTURE_SU_PER_PX = 0.45;

const EDGE_NOISE = 0.3;

/** Mask px around a point that the smooth scaling of a mask canvas mixes into it. */
const SCALING_REACH = 3;

/** Soft, noisy-edged coverage of one mask channel, written into `out` inside `rect`. */
export function groundAlpha(
    mask: Uint8Array | Uint8ClampedArray,
    w: number,
    h: number,
    channel: number,
    noise: ProtoNoise,
    out: Uint8ClampedArray = new Uint8ClampedArray(w * h),
    { x0, y0, x1, y1 }: DirtyRect = { x0: 0, y0: 0, x1: w, y1: h }
): Uint8ClampedArray {
    for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
            const m = mask[(y * w + x) * 4 + channel] / 255;

            out[y * w + x] = m <= 0 ? 0 : Math.round(smoothstep(0.35, 0.65, m + (noise.fbm(x / 9, y / 9, 3) - 0.5) * EDGE_NOISE) * 255);
        }
    }

    return out;
}

const MATERIAL_TEXTURES = new Set(Object.values(TERRAIN_MATERIALS).flatMap(({ look }) => Object.values(look).map(({ texture }) => texture)));

/** Whether only the painted ground is made of this picture. */
export const isMaterialTexture = (key: string): boolean => MATERIAL_TEXTURES.has(key);

interface Layer {
    id: string;
    /** Place in the materials of the scene, four to a mask texture. */
    index: number;
    cover: Coverage;
}

interface Layers {
    w: number;
    h: number;
    ground: Layer[];
    water: Layer[];
    /** All painted water together. */
    pool: Coverage;
}

/** Layers of the materials that stay where they were in the list are taken from `before`. */
function layersOf(scene: TerrainScene, set: MaskSet, createCanvas: MakeCanvas, before?: Layers): Layers {
    const { w, h } = set;

    const noise = makeNoise(mulberry32(hashSeed(`m${scene.seed}`)));

    const ground: Layer[] = [];

    const water: Layer[] = [];

    scene.materials.forEach((id, i) => {
        if (!set.data[i >> 2] || !groundMaterial(id)) return;

        const list = isCutOut(id) ? 'water' : 'ground';

        const layer = before?.[list].find((l) => l.id === id && l.index === i) ?? {
            id,
            index: i,
            cover: createCoverage(w, h, createCanvas, (out, rect) => groundAlpha(set.data[i >> 2], w, h, i & 3, noise, out, rect)),
        };

        (list === 'water' ? water : ground).push(layer);
    });

    if (before && before.water.length === water.length && water.every((l) => before.water.includes(l))) return { ...before, ground };

    const pool = createCoverage(w, h, createCanvas, (out, rect) => {
        const { x0, y0, x1, y1 } = rect;

        const some = water.filter((l) => l.cover.anyIn(rect));

        for (let y = y0; y < y1; y++)
            for (let i = y * w + x0; i < y * w + x1; i++) out[i] = some.reduce((max, l) => Math.max(max, l.cover.alpha[i]), 0);
    });

    return { w, h, ground, water, pool };
}

/** A part of the masks in su, with what the scaling mixes into it. */
function boxOf({ x0, y0, x1, y1 }: DirtyRect, { w, h }: Layers, s: { w: number; h: number }): Box {
    const [kx, ky] = [s.w / w, s.h / h];

    return [(x0 - SCALING_REACH) * kx, (y0 - SCALING_REACH) * ky, (x1 + SCALING_REACH) * kx, (y1 + SCALING_REACH) * ky];
}

const wholeOf = ({ w, h }: Layers): DirtyRect => ({ x0: 0, y0: 0, x1: w, y1: h });

const waterOf = (l: Layers): PaintedWater | null => (l.pool.anyIn(wholeOf(l)) ? { mask: new Uint8Array(l.pool.alpha.buffer), w: l.w, h: l.h } : null);

/** Painted water as a coverage mask for the water field; null without any water material painted. */
export function groundWaterExtra(scene: TerrainScene, set: MaskSet): PaintedWater | null {
    return scene.mode === 'location' ? waterOf(layersOf(scene, set, defaultCanvas)) : null;
}

export interface GroundSource {
    scene: TerrainScene;
    set: MaskSet;
    tex: Map<string, CanvasImageSource>;
    style: TerrainStyle;
}

/** `area` is the part of the settlement the canvas shows; absent = all of it. */
type PaintPart = (c: CanvasRenderingContext2D, area?: Box) => void;

/**
 * Painted ground materials for a settlement scene: each is a texture (a wash over paper in ink) masked by its soft-edged
 * channel and drawn between the generated ground and the fields; water materials only feed the water field.
 */
export interface SettlementGround {
    /** Other masks: everything is read anew. */
    setSource(source: GroundSource): void;
    /** Another scene over the same masks, or pictures that have arrived: the parts to paint anew, null = everything. */
    follow(scene: TerrainScene, loaded: readonly string[]): Box[] | null;
    /** The masks changed inside `rect` of the textures `only` (absent = anywhere): the part of the settlement to paint anew. */
    touch(rect?: DirtyRect | null, only?: readonly number[] | null): Box | null;
    paint: PaintPart;
    /** Clears the painted water out of the content so the water shader shows through. */
    cut: PaintPart;
    /** The same object until the painted water changes. */
    water(): PaintedWater | null;
}

/** A cleared canvas of that size; the last one is kept, parts of a map are all of one size. */
function createScratch(createCanvas: MakeCanvas): (w: number, h: number) => CanvasRenderingContext2D {
    let spare: HTMLCanvasElement | null = null;

    return (w, h) => {
        const kept = spare?.width === w && spare.height === h;

        spare = kept ? spare! : createCanvas(w, h);

        const c = spare.getContext('2d')!;

        if (kept) {
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, w, h);
        }

        return c;
    };
}

/** Fills the settlement with a material; its picture becomes a canvas once. */
function createFill(createCanvas: MakeCanvas) {
    const textures = new Map<CanvasImageSource, HTMLCanvasElement>();

    function textureOf(img: CanvasImageSource): HTMLCanvasElement {
        const canvas = textures.get(img) ?? asCanvas(img, createCanvas);

        textures.set(img, canvas);

        return canvas;
    }

    return (t: CanvasRenderingContext2D, id: string, { tex, style }: GroundSource, s: { w: number; h: number }): void => {
        const look = getMaterial(id).look[style];

        const img = tex.get(look.texture) ?? null;

        const pat = img && t.createPattern(textureOf(img), 'repeat');

        pat?.setTransform(patMatrix(0, 0, 0, TEXTURE_SU_PER_PX));

        fillMaterial(
            t,
            look,
            style,
            s,
            pat &&
                (() => {
                    t.fillStyle = pat;
                    t.fillRect(0, 0, s.w, s.h);
                })
        );
    };
}

function maskRect({ w, h }: Layers, s: { w: number; h: number }, area: Box | undefined): DirtyRect {
    const [x0, y0, x1, y1] = area ?? [0, 0, s.w, s.h];

    return {
        x0: Math.floor((x0 / s.w) * w) - SCALING_REACH,
        y0: Math.floor((y0 / s.h) * h) - SCALING_REACH,
        x1: Math.ceil((x1 / s.w) * w) + SCALING_REACH,
        y1: Math.ceil((y1 / s.h) * h) + SCALING_REACH,
    };
}

export function createSettlementGround(createCanvas: MakeCanvas = defaultCanvas): SettlementGround {
    let source: GroundSource | null = null;

    let layers: Layers | null = null;

    /** Versions of different pools say nothing about each other. */
    let water: { pool: Coverage; version: number; value: PaintedWater | null } | null = null;

    const scratch = createScratch(createCanvas);

    const fill = createFill(createCanvas);

    return {
        setSource(next) {
            source = next;
            layers = layersOf(next.scene, next.set, createCanvas);
            water = null;
        },
        follow(scene, loaded) {
            if (!source || !layers) return [];

            const { scene: before, set } = source;

            const s = scene.settlement;

            source = { ...source, scene, style: scene.style };

            if (scene.style !== before.style || scene.seed !== before.seed || s?.w !== before.settlement?.w || s?.h !== before.settlement?.h) {
                this.setSource(source);

                return null;
            }

            const old = [...layers.ground, ...layers.water];

            const kept = layersOf(scene, set, createCanvas, layers);

            const now = [...kept.ground, ...kept.water];

            const others = [
                ...old.filter((l) => !now.includes(l)),
                ...now.filter((l) => !old.includes(l) || loaded.includes(getMaterial(l.id).look[scene.style].texture)),
            ];

            layers = kept;

            return s ? others.flatMap((l) => l.cover.filled().map((rect) => boxOf(rect, kept, s))) : [];
        },
        touch(rect, only) {
            const s = source?.scene.settlement;

            if (!layers || !s) return null;

            const touched = (l: Layer) => !only || only.includes(l.index >> 2);

            const { ground, water: wet, pool } = layers;

            for (const l of [...ground, ...wet]) if (touched(l)) l.cover.touch(rect ?? null);

            if (wet.some(touched)) pool.touch(rect ?? null);

            return boxOf(rect ?? wholeOf(layers), layers, s);
        },
        paint(c, area) {
            const s = source?.scene.settlement;

            if (!layers || !s) return;

            const rect = maskRect(layers, s, area);

            for (const l of layers.ground) {
                if (!l.cover.anyIn(rect)) continue;

                const t = scratch(c.canvas.width, c.canvas.height);

                t.setTransform(c.getTransform());
                fill(t, l.id, source!, s);
                t.globalCompositeOperation = 'destination-in';
                t.imageSmoothingQuality = 'high';
                t.drawImage(l.cover.canvas(), 0, 0, s.w, s.h);
                c.save();
                c.setTransform(1, 0, 0, 1, 0, 0);
                c.drawImage(t.canvas, 0, 0);
                c.restore();
            }
        },
        cut(c, area) {
            const s = source?.scene.settlement;

            if (!layers || !s || !layers.pool.anyIn(maskRect(layers, s, area))) return;

            c.save();
            c.globalCompositeOperation = 'destination-out';
            c.imageSmoothingQuality = 'high';
            c.drawImage(layers.pool.canvas(), 0, 0, s.w, s.h);
            c.restore();
        },
        water() {
            if (!layers) return null;

            const { pool } = layers;

            const value = waterOf(layers);

            if (water?.pool !== pool || water.version !== pool.version) water = { pool, version: pool.version, value };

            return water.value;
        },
    };
}
