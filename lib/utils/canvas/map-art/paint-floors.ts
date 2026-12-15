import {
    type ArtCtx,
    blockedSprite,
    cellBox,
    type PaintEnv,
    type PixelRect,
    TEXTURE_PX,
    touchesBox,
} from './assets';

import { BLOCKED_LOOK } from '@/lib/constants/map-art/blocked-look';
import { floorMaterial } from '@/lib/constants/map-art/materials';
import {
    edgeCellsOf,
    edgeSegment,
    edgesOfCell,
} from '@/lib/utils/battle/grid/edge-keys';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { HEX_H, hexCenter, hexVertices } from '@/lib/utils/battle/grid/hex';
import { gridMetrics } from '@/lib/utils/battle/grid/layout';
import {
    decodeFloors,
    type FloorChunks,
} from '@/lib/utils/battle/map-art/floors';
import { floorRegionSeeds } from '@/lib/utils/battle/map-art/regions';
import { CHUNK_SIDE, chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { seedHash } from '@/lib/utils/battle/tiles/variant';
import type { GridKind, GridPoint } from '@/types/battle-grid';

const STRIP = 0.4;

const NOISE = 0.55;

const TAPER_MIN = 0.3;

function codeAt(chunks: FloorChunks, x: number, y: number): number {
    if (x < 0 || y < 0) return 0;

    return (
        chunks[
            chunkKey(Math.floor(x / CHUNK_SIDE), Math.floor(y / CHUNK_SIDE))
        ]?.[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] ?? 0
    );
}

export function cellPoints(
    grid: GridKind,
    p: GridPoint
): { x: number; y: number }[] {
    if (grid === 'hex') return hexVertices(p);

    const r = gridMetrics(grid).cellRect(p);

    return [
        { x: r.x, y: r.y },
        { x: r.x + r.width, y: r.y },
        { x: r.x + r.width, y: r.y + r.height },
        { x: r.x, y: r.y + r.height },
    ];
}

function addCellPath(
    ctx: ArtCtx,
    grid: GridKind,
    p: GridPoint,
    k: number
): void {
    cellPoints(grid, p).forEach((v, i) => {
        if (i === 0) ctx.moveTo(v.x * k, v.y * k);
        else ctx.lineTo(v.x * k, v.y * k);
    });

    ctx.closePath();
}

function regionMatrix(value: number, s: number): DOMMatrix2DInit {
    const angle = ((value % 4) * Math.PI) / 2;

    const cos = Math.cos(angle) * s;

    const sin = Math.sin(angle) * s;

    return {
        a: cos,
        b: sin,
        c: -sin,
        d: cos,
        e: ((value >>> 4) % 256) * s,
        f: ((value >>> 12) % 256) * s,
    };
}

function isSkipped(env: PaintEnv, code: number): boolean {
    return env.skipAnimated && !!floorMaterial(code)?.animation;
}

function paintRegions(env: PaintEnv, chunks: FloorChunks): void {
    const { ctx, map, grid, k, seed, clip, patterns, cellPx } = env;

    const seeds = floorRegionSeeds(chunks, map, seed);

    const groups = new Map<number, { code: number; cells: GridPoint[] }>();

    for (let y = 0; y < map.rows; y++)
        for (let x = 0; x < map.cols; x++) {
            const code = codeAt(chunks, x, y);

            if (!code || isSkipped(env, code)) continue;

            if (!touchesBox(clip, cellBox(grid, { x, y }, k))) continue;

            const value = seeds[y * map.cols + x];

            const group = groups.get(value) ?? { code, cells: [] };

            group.cells.push({ x, y });
            groups.set(value, group);
        }

    for (const [value, { code, cells }] of groups) {
        const texture = floorMaterial(code)?.texture;

        const pattern = texture
            ? patterns.get(texture, regionMatrix(value, cellPx / TEXTURE_PX))
            : null;

        if (!pattern) continue;

        ctx.fillStyle = pattern;
        ctx.beginPath();

        for (const c of cells) addCellPath(ctx, grid, c, k);

        ctx.fill();
    }
}

function paintSoftEdges(env: PaintEnv, chunks: FloorChunks): void {
    const { map, grid, k, cellPx, clip, patterns } = env;

    const metrics = gridMetrics(grid);

    for (let y = 0; y < map.rows; y++)
        for (let x = 0; x < map.cols; x++) {
            const a = { x, y };

            const code = codeAt(chunks, x, y);

            if (!code || isSkipped(env, code)) continue;

            if (!touchesBox(clip, cellBox(grid, a, k), cellPx)) continue;

            const texture = floorMaterial(code)?.texture;

            if (!texture) continue;

            for (const key of edgesOfCell(grid, a)) {
                const [c0, c1] = edgeCellsOf(grid, key);

                const b = c0.x === x && c0.y === y ? c1 : c0;

                if (b.x < 0 || b.y < 0 || b.x >= map.cols || b.y >= map.rows)
                    continue;

                const other = codeAt(chunks, b.x, b.y);

                if (!other || other === code) continue;

                paintStrip(env, key, metrics.cellRect(b), texture, patterns);
            }
        }
}

const BAND_COUNT = 8;

const BAND_ALPHA = 0.11;

const BANDS = Array.from({ length: BAND_COUNT }, (_, i) => ({
    depth: 1 - (i / BAND_COUNT) * 0.85,
    alpha: BAND_ALPHA,
}));

const SAMPLES = 8;

const LATTICE = 0.35;

function lattice(seed: string, ix: number, iy: number): number {
    return (seedHash(`${seed}:${ix}:${iy}`) % 1000) / 1000;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

export function edgeNoise(seed: string, x: number, y: number): number {
    const ix = Math.floor(x);

    const iy = Math.floor(y);

    const fx = smooth(x - ix);

    const fy = smooth(y - iy);

    const top =
        lattice(seed, ix, iy) * (1 - fx) + lattice(seed, ix + 1, iy) * fx;

    const bottom =
        lattice(seed, ix, iy + 1) * (1 - fx) +
        lattice(seed, ix + 1, iy + 1) * fx;

    return top * (1 - fy) + bottom * fy;
}

function paintStrip(
    env: PaintEnv,
    key: string,
    target: { x: number; y: number; width: number; height: number },
    texture: string,
    patterns: PaintEnv['patterns']
): void {
    const { ctx, grid, k, cellPx, seed } = env;

    const pattern = patterns.get(texture);

    if (!pattern) return;

    const [p, q] = edgeSegment(grid, key);

    const mx = ((p.x + q.x) / 2) * k;

    const my = ((p.y + q.y) / 2) * k;

    let nx = (target.x + target.width / 2) * k - mx;

    let ny = (target.y + target.height / 2) * k - my;

    const len = Math.hypot(nx, ny) || 1;

    nx /= len;
    ny /= len;

    const depth = STRIP * cellPx;

    const step = cellPx * LATTICE;

    const points = Array.from({ length: SAMPLES + 1 }, (_, i) => {
        const t = i / SAMPLES;

        const x = (p.x + (q.x - p.x) * t) * k;

        const y = (p.y + (q.y - p.y) * t) * k;

        return {
            x,
            y,
            n: edgeNoise(`${seed}:edge`, x / step, y / step),
            taper: TAPER_MIN + (1 - TAPER_MIN) * Math.sin(Math.PI * t),
        };
    });

    ctx.save();
    ctx.fillStyle = pattern;

    for (const band of BANDS) {
        ctx.globalAlpha = band.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x * k, p.y * k);
        ctx.lineTo(q.x * k, q.y * k);

        for (let i = SAMPLES; i >= 0; i--) {
            const { x, y, n, taper } = points[i];

            const off =
                depth * band.depth * taper * (1 - NOISE + 2 * NOISE * n);

            ctx.lineTo(x + nx * off, y + ny * off);
        }

        ctx.closePath();
        ctx.fill();
    }

    ctx.restore();
}

function paintBlockedCell(
    env: PaintEnv,
    cell: GridPoint,
    box: PixelRect
): void {
    const { ctx, grid, k, cellPx } = env;

    ctx.save();
    ctx.beginPath();
    addCellPath(ctx, grid, cell, k);
    ctx.fillStyle = BLOCKED_LOOK.fill;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = BLOCKED_LOOK.hatch;
    ctx.lineWidth = Math.max(1, cellPx * BLOCKED_LOOK.width);
    ctx.beginPath();

    const gap = cellPx * BLOCKED_LOOK.spacing * Math.SQRT2;

    for (let d = -box.height; d < box.width; d += gap) {
        ctx.moveTo(box.x + d, box.y);
        ctx.lineTo(box.x + d + box.height, box.y + box.height);
    }

    ctx.stroke();
    ctx.restore();
}

function paintBlocked(env: PaintEnv): void {
    const { ctx, scene, grid, k, clip, assets } = env;

    for (const [key, material] of Object.entries(scene.blocked)) {
        const cell = parseCellKey(key);

        const box = cellBox(grid, cell, k);

        if (!touchesBox(clip, box)) continue;

        const sprite = material ? blockedSprite(material) : undefined;

        const image = sprite ? assets.get(sprite) : undefined;

        if (material === null || !sprite) {
            paintBlockedCell(env, cell, box);

            continue;
        }

        if (!image) continue;

        if (grid === 'hex') {
            const c = hexCenter(cell);

            const side = HEX_H * k;

            ctx.drawImage(
                image,
                c.x * k - side / 2,
                c.y * k - side / 2,
                side,
                side
            );
        } else ctx.drawImage(image, box.x, box.y, box.width, box.height);
    }
}

export function paintFloors(env: PaintEnv): void {
    const chunks = decodeFloors(env.scene.floors);

    paintRegions(env, chunks);

    if (!env.scene.hardEdges) paintSoftEdges(env, chunks);

    paintBlocked(env);
}
