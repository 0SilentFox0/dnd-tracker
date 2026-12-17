import type { Building } from '@/types/terrain';

export type Point = [number, number];

const ROUND_SEGMENTS = 16;

function localOutline(b: Pick<Building, 'w' | 'h' | 'shape'>): Point[] {
    const hw = b.w / 2;

    const hh = b.h / 2;

    if (b.shape === 'L') {
        return [
            [-hw, -hh],
            [hw, -hh],
            [hw, 0],
            [0, 0],
            [0, hh],
            [-hw, hh],
        ];
    }

    if (b.shape === 'round') {
        return Array.from({ length: ROUND_SEGMENTS }, (_, i) => {
            const a = (i / ROUND_SEGMENTS) * Math.PI * 2;

            return [Math.cos(a) * hw, Math.sin(a) * hh] as Point;
        });
    }

    return [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
    ];
}

export function buildingPolygon(b: Building): Point[] {
    const cos = Math.cos(b.r);

    const sin = Math.sin(b.r);

    return localOutline(b).map(([u, v]) => [
        b.x + u * cos - v * sin,
        b.y + u * sin + v * cos,
    ]);
}

export function polygonBounds(poly: readonly Point[]) {
    let x0 = Infinity;

    let y0 = Infinity;

    let x1 = -Infinity;

    let y1 = -Infinity;

    for (const [x, y] of poly) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
    }

    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
