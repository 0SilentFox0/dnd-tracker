import { clamp } from '@/lib/utils/common/clamp';
import { buildingPolygon, type Point } from '@/lib/utils/terrain/buildings/geometry';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Building, TerrainPath, TerrainScene } from '@/types/terrain';

export interface BuildingBlockers {
    masks: MaskSet;
    waterIdx: number[];
    roads: TerrainPath[];
    /** Scene size, when the mask resolution differs from it. */
    size?: { w: number; h: number };
}

const EPS = 1e-6;

const WATER_COVERAGE = 96;

const SAMPLE_STEP_PX = 6;

const WATER_MATERIALS = new Set(['water', 'deep-water', 'river', 'harbor-water']);

function cross(o: Point, a: Point, b: Point) {
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point) {
    const d1 = cross(c, d, a);

    const d2 = cross(c, d, b);

    const d3 = cross(a, b, c);

    const d4 = cross(a, b, d);

    return d1 * d2 < -EPS && d3 * d4 < -EPS;
}

function pointSegDist(p: Point, a: Point, b: Point) {
    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const len2 = dx * dx + dy * dy;

    const t = len2 === 0 ? 0 : clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2, 0, 1);

    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function segSegDist(a: Point, b: Point, c: Point, d: Point) {
    if (segmentsCross(a, b, c, d)) return 0;

    return Math.min(
        pointSegDist(a, c, d),
        pointSegDist(b, c, d),
        pointSegDist(c, a, b),
        pointSegDist(d, a, b)
    );
}

function strictlyInside(poly: readonly Point[], p: Point) {
    for (let i = 0; i < poly.length; i++) {
        if (pointSegDist(p, poly[i], poly[(i + 1) % poly.length]) < 1e-4) return false;
    }

    let inside = false;

    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];

        const [xj, yj] = poly[j];

        if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
            inside = !inside;
        }
    }

    return inside;
}

function probes(poly: readonly Point[]): Point[] {
    const out: Point[] = [];

    let cx = 0;

    let cy = 0;

    for (let i = 0; i < poly.length; i++) {
        const a = poly[i];

        const b = poly[(i + 1) % poly.length];

        out.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        cx += a[0];
        cy += a[1];
    }

    out.push([cx / poly.length, cy / poly.length]);

    return out;
}

function polygonsOverlap(a: readonly Point[], b: readonly Point[]) {
    for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < b.length; j++) {
            if (segmentsCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
        }
    }

    return probes(a).some((p) => strictlyInside(b, p)) || probes(b).some((p) => strictlyInside(a, p));
}

function polygonsDistance(a: readonly Point[], b: readonly Point[]) {
    if (polygonsOverlap(a, b)) return 0;

    let min = Infinity;

    for (let i = 0; i < a.length; i++) {
        for (let j = 0; j < b.length; j++) {
            min = Math.min(min, segSegDist(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length]));
        }
    }

    return min;
}

function touchesRoad(poly: readonly Point[], road: TerrainPath) {
    const half = road.w / 2;

    for (let k = 1; k < road.pts.length; k++) {
        const a = road.pts[k - 1];

        const b = road.pts[k];

        for (let i = 0; i < poly.length; i++) {
            if (segSegDist(poly[i], poly[(i + 1) % poly.length], a, b) < half - EPS) return true;
        }

        if (strictlyInside(poly, a) || strictlyInside(poly, b)) return true;
    }

    return false;
}

function wetAt(blockers: BuildingBlockers, x: number, y: number) {
    const { masks, waterIdx, size } = blockers;

    const mx = Math.floor(size ? (x / size.w) * masks.w : x);

    const my = Math.floor(size ? (y / size.h) * masks.h : y);

    if (mx < 0 || my < 0 || mx >= masks.w || my >= masks.h) return false;

    return waterIdx.some((idx) => {
        const mask = masks.data[idx >> 2];

        return !!mask && mask[(my * masks.w + mx) * 4 + (idx & 3)] >= WATER_COVERAGE;
    });
}

function touchesWater(poly: readonly Point[], blockers: BuildingBlockers) {
    if (blockers.waterIdx.length === 0) return false;

    if (probes(poly).some(([x, y]) => wetAt(blockers, x, y))) return true;

    const xs = poly.map((p) => p[0]);

    const ys = poly.map((p) => p[1]);

    const step = SAMPLE_STEP_PX * (blockers.size ? blockers.size.w / blockers.masks.w : 1);

    const x0 = Math.min(...xs);

    const x1 = Math.max(...xs);

    const y0 = Math.min(...ys);

    const y1 = Math.max(...ys);

    for (let y = y0; y <= y1; y += step) {
        for (let x = x0; x <= x1; x += step) {
            if (strictlyInside(poly, [x, y]) && wetAt(blockers, x, y)) return true;
        }
    }

    return false;
}

export function collides(
    b: Building,
    others: readonly Building[],
    blockers: BuildingBlockers
): boolean {
    const poly = buildingPolygon(b);

    for (const other of others) {
        if (other.id === b.id) continue;

        const otherPoly = buildingPolygon(other);

        if (polygonsOverlap(poly, otherPoly)) return true;

        const touching = polygonsDistance(poly, otherPoly) < 1e-4;

        if (touching && b.kind !== 'wall-tower' && other.kind !== 'wall-tower') return true;
    }

    if (blockers.roads.some((road) => touchesRoad(poly, road))) return true;

    return touchesWater(poly, blockers);
}

export function blockersFor(scene: TerrainScene, masks: MaskSet): BuildingBlockers {
    const waterIdx = scene.materials.flatMap((id, i) => (WATER_MATERIALS.has(id) ? [i] : []));

    return {
        masks,
        waterIdx,
        roads: scene.paths.filter((p) => p.kind === 'road' || p.kind === 'river'),
        size: scene.size,
    };
}
