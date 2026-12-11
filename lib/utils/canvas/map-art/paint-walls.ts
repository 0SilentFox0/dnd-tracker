import { type ArtCtx, type PaintEnv, touches, wallTexture } from './assets';

import { bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import { type WallRun, wallRuns } from '@/lib/utils/battle/map-art/wall-runs';

export const WALL_THICKNESS = 0.25;

export const wallThicknessOf = (scene: { wallThickness?: number }): number =>
    scene.wallThickness ?? WALL_THICKNESS;

const BEVEL_LIGHT = 'rgba(255,255,255,0.32)';

const BEVEL_DARK = 'rgba(0,0,0,0.38)';

interface Disc {
    x: number;
    y: number;
    material: string;
}

function trace(ctx: ArtCtx, runs: WallRun[], k: number): void {
    ctx.beginPath();

    for (const run of runs) {
        run.points.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x * k, p.y * k);
            else ctx.lineTo(p.x * k, p.y * k);
        });

        if (run.closed) ctx.closePath();
    }
}

function discs(ctx: ArtCtx, list: Disc[], radius: number): void {
    ctx.beginPath();

    for (const d of list) {
        ctx.moveTo(d.x + radius, d.y);
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
    }

    ctx.fill();
}

function drawBody(
    ctx: ArtCtx,
    runs: WallRun[],
    list: Disc[],
    k: number,
    width: number
): void {
    ctx.lineWidth = width;
    trace(ctx, runs, k);
    ctx.stroke();
    discs(ctx, list, width / 2);
}

function paintBevel(env: PaintEnv, runs: WallRun[], list: Disc[], t: number): void {
    const { ctx, k, cellPx, clip, map, createLayer } = env;

    if (!createLayer) return;

    const o = Math.max(1, 0.04 * cellPx);

    const base = clip ?? { x: 0, y: 0, ...bakePixelSize(map, cellPx) };

    const area = {
        x: base.x - o,
        y: base.y - o,
        width: base.width + 2 * o,
        height: base.height + 2 * o,
    };

    const w = Math.ceil(area.width);

    const h = Math.ceil(area.height);

    const mask = createLayer(w, h);

    const rim = createLayer(w, h);

    const m = mask.ctx;

    m.translate(-area.x, -area.y);
    m.fillStyle = '#000000';
    m.strokeStyle = '#000000';
    m.lineJoin = 'round';
    m.lineCap = 'butt';
    drawBody(m, runs, list, k, t);

    for (const [d, colour] of [
        [o, BEVEL_LIGHT],
        [-o, BEVEL_DARK],
    ] as const) {
        const r = rim.ctx;

        r.clearRect(0, 0, w, h);
        r.globalCompositeOperation = 'source-over';
        r.drawImage(mask.canvas, 0, 0);
        r.globalCompositeOperation = 'destination-out';
        r.drawImage(mask.canvas, d, d);
        r.globalCompositeOperation = 'source-in';
        r.fillStyle = colour;
        r.fillRect(0, 0, w, h);
        r.globalCompositeOperation = 'source-over';
        ctx.drawImage(rim.canvas, area.x, area.y);
    }
}

export function paintWalls(env: PaintEnv): void {
    const { ctx, scene, grid, k, cellPx, clip, patterns } = env;

    const { runs: allRuns, joints } = wallRuns(scene, grid);

    const t = wallThicknessOf(scene) * cellPx;

    const pad = cellPx + t;

    const runs = allRuns.filter((r) => {
        const xs = r.points.map((p) => p.x * k);

        const ys = r.points.map((p) => p.y * k);

        return touches(clip, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), pad);
    });

    const list: Disc[] = joints
        .filter((j) => j.kind === 'tee' || j.kind === 'end')
        .map((j) => ({ x: j.at.x * k, y: j.at.y * k, material: j.material }))
        .filter((d) => touches(clip, d.x, d.y, d.x, d.y, pad));

    if (!runs.length) return;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 0.15 * cellPx;
    ctx.shadowOffsetX = 0.04 * cellPx;
    ctx.shadowOffsetY = 0.06 * cellPx;
    drawBody(ctx, runs, list, k, t);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 0.3 * cellPx;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    drawBody(ctx, runs, list, k, t);
    ctx.restore();

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    drawBody(ctx, runs, list, k, t + 2 * Math.max(1, 0.04 * cellPx));
    ctx.restore();

    const materials = new Set([...runs.map((r) => r.material), ...list.map((d) => d.material)]);

    for (const material of materials) {
        const texture = wallTexture(material);

        const pattern = texture ? patterns.get(texture) : null;

        if (!pattern) continue;

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'butt';
        ctx.strokeStyle = pattern;
        ctx.fillStyle = pattern;
        drawBody(
            ctx,
            runs.filter((r) => r.material === material),
            list.filter((d) => d.material === material),
            k,
            t
        );
        ctx.restore();
    }

    paintBevel(env, runs, list, t);
}
