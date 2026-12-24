import { getMaterial } from '@/lib/constants/terrain';
import { drawInkWash } from '@/lib/utils/canvas/terrain/ink-wash';
import { patMatrix } from '@/lib/utils/canvas/terrain/settlement/style';
import { smoothstep } from '@/lib/utils/common/easing';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { hashSeed, makeNoise, mulberry32, type ProtoNoise } from '@/lib/utils/terrain/settlement/rng';
import type { TerrainScene, TerrainStyle } from '@/types/terrain';

export const SETTLEMENT_WATER_MATERIALS = ['river', 'harbor-water'] as const;

const TEXTURE_SU_PER_PX = 0.45;

const EDGE_NOISE = 0.3;

/** Soft, noisy-edged coverage of one mask channel. */
export function groundAlpha(mask: Uint8Array | Uint8ClampedArray, w: number, h: number, channel: number, noise: ProtoNoise): Uint8ClampedArray {
    const out = new Uint8ClampedArray(w * h);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const m = mask[(y * w + x) * 4 + channel] / 255;

            if (m <= 0) continue;

            out[y * w + x] = Math.round(smoothstep(0.35, 0.65, m + (noise.fbm(x / 9, y / 9, 3) - 0.5) * EDGE_NOISE) * 255);
        }
    }

    return out;
}

type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

const defaultCanvas: MakeCanvas = (w, h) => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

const isWaterMaterial = (id: string) => (SETTLEMENT_WATER_MATERIALS as readonly string[]).includes(id);

function groundMaterial(id: string) {
    try {
        const m = getMaterial(id);

        return m.modes.includes('location') ? m : null;
    } catch {
        return null;
    }
}

interface Layer {
    id: string;
    alpha: Uint8ClampedArray;
}

function layersOf(scene: TerrainScene, set: MaskSet) {
    const noise = makeNoise(mulberry32(hashSeed(`m${scene.seed}`)));

    const ground: Layer[] = [];

    const water: Layer[] = [];

    scene.materials.forEach((id, i) => {
        const data = set.data[i >> 2];

        if (!data || !groundMaterial(id)) return;

        const alpha = groundAlpha(data, set.w, set.h, i & 3, noise);

        if (!alpha.some((v) => v > 0)) return;

        (isWaterMaterial(id) ? water : ground).push({ id, alpha });
    });

    return { ground, water };
}

function waterMask(layers: Layer[], size: number): Uint8Array {
    const out = new Uint8Array(size);

    for (const l of layers) for (let i = 0; i < size; i++) if (l.alpha[i] > out[i]) out[i] = l.alpha[i];

    return out;
}

/** Painted water as a coverage mask for the water field; null without any water material painted. */
export function groundWaterExtra(scene: TerrainScene, set: MaskSet): { mask: Uint8Array; w: number; h: number } | null {
    if (scene.mode !== 'location') return null;

    const { water } = layersOf(scene, set);

    return water.length ? { mask: waterMask(water, set.w * set.h), w: set.w, h: set.h } : null;
}

export interface SettlementGround {
    paint(c: CanvasRenderingContext2D): void;
    /** Clears the painted water out of the content so the water shader shows through. */
    cut(c: CanvasRenderingContext2D): void;
    water: { mask: Uint8Array; w: number; h: number } | null;
}

/**
 * Painted ground materials for a settlement scene: each is a texture (a wash over paper in ink) masked by its soft-edged
 * channel and drawn between the generated ground and the fields; water materials only feed the water field.
 */
export function settlementGround(scene: TerrainScene, set: MaskSet, tex: Map<string, CanvasImageSource>, style: TerrainStyle, createCanvas: MakeCanvas = defaultCanvas): SettlementGround {
    const { ground, water } = layersOf(scene, set);

    const s = scene.settlement;

    const maskCanvas = (alpha: Uint8ClampedArray) => {
        const cv = createCanvas(set.w, set.h);

        const ctx = cv.getContext('2d')!;

        const img = ctx.createImageData(set.w, set.h);

        for (let i = 0; i < alpha.length; i++) img.data[i * 4 + 3] = alpha[i];

        ctx.putImageData(img, 0, 0);

        return cv;
    };

    const withMask = (c: CanvasRenderingContext2D, alpha: Uint8ClampedArray, draw: (t: CanvasRenderingContext2D) => void, op: 'destination-in' | 'destination-out') => {
        if (!s) return;

        const m = c.getTransform();

        const t = createCanvas(c.canvas.width, c.canvas.height);

        const tc = t.getContext('2d')!;

        tc.setTransform(m);
        draw(tc);
        tc.globalCompositeOperation = op;
        tc.imageSmoothingQuality = 'high';
        tc.drawImage(maskCanvas(alpha), 0, 0, s.w, s.h);
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.drawImage(t, 0, 0);
        c.restore();
    };

    return {
        paint(c) {
            if (!s) return;

            for (const l of ground) {
                const look = getMaterial(l.id).look[style];

                const img = tex.get(look.texture);

                withMask(
                    c,
                    l.alpha,
                    (t) => {
                        const fill = () => {
                            const pat = img ? t.createPattern(img, 'repeat') : null;

                            pat?.setTransform(patMatrix(0, 0, 0, TEXTURE_SU_PER_PX));
                            t.fillStyle = pat ?? look.palette[0];
                            t.fillRect(0, 0, s.w, s.h);
                        };

                        if (style === 'ink' && img) drawInkWash(t, look.palette[0], s, fill);
                        else fill();
                    },
                    'destination-in'
                );
            }
        },
        cut(c) {
            if (!s || !water.length) return;

            const merged = waterMask(water, set.w * set.h);

            c.save();
            c.globalCompositeOperation = 'destination-out';
            c.imageSmoothingQuality = 'high';
            c.drawImage(maskCanvas(new Uint8ClampedArray(merged)), 0, 0, s.w, s.h);
            c.restore();
        },
        water: water.length ? { mask: waterMask(water, set.w * set.h), w: set.w, h: set.h } : null,
    };
}
