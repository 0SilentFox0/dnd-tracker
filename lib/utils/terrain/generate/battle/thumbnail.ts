import { getMaterial } from '@/lib/constants/terrain';
import { edgeSegment } from '@/lib/utils/battle/grid/edge-keys';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

export interface Thumbnail {
    w: number;
    h: number;
    rgba: Uint8ClampedArray;
}

type Rgb = [number, number, number];

const MAX_SIDE = 320;

const WALL: Rgb = [30, 24, 20];

const hexToRgb = (hex: string): Rgb => {
    const n = Number.parseInt(hex.slice(1), 16);

    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const colorOf = (id: string): Rgb => hexToRgb(getMaterial(id).look.color.palette[0]);

function stampColor(type: string): Rgb {
    if (/tree|pine|oak/.test(type)) return [34, 92, 44];

    if (/rock|boulder|pillar|statue/.test(type)) return [120, 120, 116];

    if (/bush/.test(type)) return [88, 112, 52];

    return [120, 84, 52];
}

function dot(img: Thumbnail, cx: number, cy: number, r: number, rgb: Rgb): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
            if (x < 0 || y < 0 || x >= img.w || y >= img.h || Math.hypot(x - cx, y - cy) > r) continue;

            img.rgba.set([...rgb, 255], (y * img.w + x) * 4);
        }
}

/** Flat material colours blended by mask coverage, plus stamps as dots and walls as lines. */
export function renderThumbnail(scene: TerrainScene, masks: MaskSet): Thumbnail {
    const scale = Math.min(1, MAX_SIDE / Math.max(masks.w, masks.h));

    const w = Math.max(1, Math.round(masks.w * scale));

    const h = Math.max(1, Math.round(masks.h * scale));

    const img: Thumbnail = { w, h, rgba: new Uint8ClampedArray(w * h * 4) };

    const base = colorOf(scene.base);

    const layers = scene.materials.map(colorOf);

    for (let y = 0; y < h; y++) {
        const sy = Math.min(masks.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const sx = Math.min(masks.w - 1, Math.floor(x / scale));

            const px = (sy * masks.w + sx) * 4;

            let [r, g, b] = base;

            layers.forEach((rgb, m) => {
                const a = (masks.data[m >> 2]?.[px + (m & 3)] ?? 0) / 255;

                r += (rgb[0] - r) * a;
                g += (rgb[1] - g) * a;
                b += (rgb[2] - b) * a;
            });

            img.rgba.set([r, g, b, 255], (y * w + x) * 4);
        }
    }

    const { battle } = scene;

    if (battle) {
        const cellOut = (masks.w * scale) / battle.cols;

        for (const key of Object.keys(battle.walls)) {
            const [a, b] = edgeSegment('square', key);

            const steps = Math.max(2, Math.ceil(cellOut));

            for (let i = 0; i <= steps; i++) {
                const t = i / steps;

                dot(img, ((a.x + (b.x - a.x) * t) / UNIT) * cellOut, ((a.y + (b.y - a.y) * t) / UNIT) * cellOut, 0.8, WALL);
            }
        }
    }

    for (const s of scene.stamps)
        dot(img, s.x * scale, s.y * scale, Math.max(1.2, ((masks.w * scale) / (scene.battle?.cols ?? 30)) * 0.3), stampColor(s.t));

    return img;
}
