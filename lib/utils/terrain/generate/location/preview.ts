import { getMaterial } from '@/lib/constants/terrain';
import { buildingPolygon } from '@/lib/utils/terrain/buildings/geometry';
import { renderWorldPreview } from '@/lib/utils/terrain/generate/world/preview';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/terrain';

type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
    const n = parseInt(hex.slice(1), 16);

    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function put(img: ImageData, x: number, y: number, c: Rgb) {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;

    const o = (y * img.width + x) * 4;

    img.data[o] = c[0];
    img.data[o + 1] = c[1];
    img.data[o + 2] = c[2];
    img.data[o + 3] = 255;
}

function disc(img: ImageData, cx: number, cy: number, r: number, c: Rgb) {
    const rr = Math.max(0.6, r);

    for (let y = Math.floor(cy - rr); y <= Math.ceil(cy + rr); y++) {
        for (let x = Math.floor(cx - rr); x <= Math.ceil(cx + rr); x++) {
            if ((x - cx) ** 2 + (y - cy) ** 2 <= rr * rr) put(img, x, y, c);
        }
    }
}

function fillPolygon(img: ImageData, poly: [number, number][], c: Rgb) {
    const ys = poly.map((p) => p[1]);

    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(img.height - 1, Math.ceil(Math.max(...ys))); y++) {
        const xs: number[] = [];

        for (let i = 0; i < poly.length; i++) {
            const [x0, y0] = poly[i];

            const [x1, y1] = poly[(i + 1) % poly.length];

            if (y0 > y + 0.5 !== y1 > y + 0.5) xs.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0));
        }

        xs.sort((a, b) => a - b);

        for (let i = 0; i + 1 < xs.length; i += 2) {
            for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) put(img, x, y, c);
        }
    }
}

/** Flat-colour composite of ground masks, streets, walls and roofs at mask resolution. */
export function renderLocationPreview(scene: TerrainScene, masks: MaskSet): ImageData {
    const img = renderWorldPreview(scene, masks);

    const k = masks.w / scene.size.w;

    const ink = scene.style === 'ink';

    const road = rgb(ink ? '#d2c7ac' : '#a68b57');

    const wall = rgb(ink ? '#4a4234' : '#3a3a38');

    for (const p of scene.paths) {
        if (p.kind === 'river') continue;

        const c = p.kind === 'wall' ? wall : road;

        for (let i = 1; i < p.pts.length; i++) {
            const [ax, ay] = p.pts[i - 1];

            const [bx, by] = p.pts[i];

            const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * k));

            for (let s = 0; s <= steps; s++) {
                const t = s / steps;

                disc(img, (ax + (bx - ax) * t) * k, (ay + (by - ay) * t) * k, (p.w / 2) * k, c);
            }
        }
    }

    for (const b of scene.buildings ?? []) {
        const color = rgb(getMaterial(b.roof).look[scene.style].palette[0]);

        fillPolygon(img, buildingPolygon(b).map(([x, y]) => [x * k, y * k] as [number, number]), color);
    }

    return img;
}
