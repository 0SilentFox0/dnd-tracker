import { drawBuilding } from '@/lib/utils/canvas/terrain/settlement/buildings/buildings';
import { drawDecorItem, drawStall } from '@/lib/utils/canvas/terrain/settlement/decor';
import { drawWallRun, drawWallTower } from '@/lib/utils/canvas/terrain/settlement/fortif/fortif';
import { drawGroundFlat, drawGroundItems, drawUserFortif } from '@/lib/utils/canvas/terrain/settlement/ground/items';
import { drawBoatStanding, drawDockStanding } from '@/lib/utils/canvas/terrain/settlement/painted/boats';
import { drawBuildingOblique } from '@/lib/utils/canvas/terrain/settlement/painted/building';
import { cachedFacades, facadePatterns } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { drawGateOblique, drawTowerOblique, drawWallSegmentOblique } from '@/lib/utils/canvas/terrain/settlement/painted/fortif';
import { drawDecorStanding, drawTreeStanding } from '@/lib/utils/canvas/terrain/settlement/painted/props';
import { type PaintCtx, polyPath, strokeLine, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawTree } from '@/lib/utils/canvas/terrain/settlement/trees/trees';
import { drawDock } from '@/lib/utils/canvas/terrain/settlement/water-objects';
import type { Bundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { fpOfItems } from '@/lib/utils/terrain/settlement/edit/footprints';
import type { PlaceReason } from '@/lib/utils/terrain/settlement/edit/validate';
import { catmull, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { liftSu, WALL_HT } from '@/lib/utils/terrain/settlement/oblique';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, Settlement, StampLook } from '@/types/maps/terrain';

export interface SettlementGhost {
    bundle: Bundle | null;
    reason: PlaceReason | null;
    at: { x: number; y: number };
    line?: { kind: 'wall' | 'road' | 'dock'; a: Pt; b: Pt; pts: Pt[]; width: number };
}

const OK = { fill: 'rgba(80,230,120,.10)', stroke: 'rgba(80,230,120,.85)' };

/** Standing objects reach above their footprint in the painted look. */
const TALL = 36;

const BAD = { fill: 'rgba(255,60,50,.22)', stroke: 'rgba(255,70,60,.95)' };

/** Bounding box of the ghost in su, padded for shadows and strokes. */
export function ghostBounds(g: SettlementGhost): [number, number, number, number] | null {
    const pts: Pt[] = [];

    if (g.line) pts.push(...g.line.pts, g.line.a, g.line.b);
    else if (g.bundle) {
        for (const f of fpOfItems(g.bundle)) pts.push([f.bb[0], f.bb[1]], [f.bb[2], f.bb[3]]);

        for (const t of g.bundle.trees) pts.push([t.x - t.r, t.y - t.r], [t.x + t.r, t.y + t.r]);

        for (const b of g.bundle.boats) pts.push([b.x - b.len, b.y - b.len], [b.x + b.len, b.y + b.len]);
    }

    if (!pts.length) return null;

    const pad = 26;

    return [
        Math.min(...pts.map((p) => p[0])) - pad,
        Math.min(...pts.map((p) => p[1])) - pad - TALL,
        Math.max(...pts.map((p) => p[0])) + pad,
        Math.max(...pts.map((p) => p[1])) + pad,
    ];
}

function drawBundle(c: CanvasRenderingContext2D, p: PaintCtx, add: Bundle): void {
    c.save();
    c.globalAlpha = 0.78;
    drawGroundItems(p, add);
    c.save();
    c.globalAlpha = 0.25;
    c.fillStyle = '#000';

    for (const b of add.houses) {
        if (b.kind === 'dome') {
            c.beginPath();
            c.arc(b.x + 6, b.y + 8, (b.r ?? 17) + 2, 0, TAU);
            c.fill();

            continue;
        }

        for (const part of partsOf(b)) {
            polyPath(c, rectCorners({ ...part, x: part.x + 5, y: part.y + 7 }, 1));
            c.fill();
        }
    }

    c.restore();

    for (const b of add.houses.slice().sort((a, z) => a.y - z.y)) drawBuilding(p, b);

    for (const d of add.decor) if (d.t === 'windmill') drawDecorItem(p, d);

    for (const s of add.stalls) drawStall(p, s);

    drawUserFortif(p, add);

    for (const t of add.trees) drawTree(p, t);

    c.restore();
}

function drawBundlePainted(c: CanvasRenderingContext2D, p: PaintCtx, add: Bundle): void {
    c.save();
    c.globalAlpha = 0.65;
    drawGroundFlat(p, add, true);

    for (const d of add.docks) drawDockStanding(p, d);

    const fac = facadePatterns(c, cachedFacades(p.createCanvas));

    const items: { y: number; draw: () => void }[] = [];

    for (const b of add.houses) items.push({ y: b.y, draw: () => drawBuildingOblique(p, b, fac) });

    for (const t of add.trees) items.push({ y: t.y, draw: () => drawTreeStanding(p, t) });

    for (const d of add.decor) items.push({ y: d.y, draw: () => drawDecorStanding(p, d) });

    for (const b of add.boats) items.push({ y: b.y, draw: () => drawBoatStanding(p, b) });

    for (const s of add.stalls) items.push({ y: s.y, draw: () => drawStall(p, s) });

    for (const t of add.utowers) items.push({ y: t.y, draw: () => drawTowerOblique(p, t) });

    for (const g of add.ugates) items.push({ y: g.y, draw: () => drawGateOblique(p, g, fac.stone) });

    for (const w of add.uwalls) {
        for (let i = 1; i < w.run.length; i++) items.push({ y: Math.max(w.run[i - 1][1], w.run[i][1]), draw: () => drawWallSegmentOblique(p, w.run[i - 1], w.run[i], liftSu(WALL_HT), true) });
    }

    for (const it of items.sort((a, z) => a.y - z.y)) it.draw();

    c.restore();
}

function drawLine(c: CanvasRenderingContext2D, p: PaintCtx, line: NonNullable<SettlementGhost['line']>, look: StampLook): void {
    const { a, b } = line;

    c.save();
    c.globalAlpha = 0.8;

    if (line.kind === 'wall' && look === 'painted') {
        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 70));

        const pt = (i: number): Pt => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];

        for (let i = 0; i < n; i++) drawWallSegmentOblique(p, pt(i), pt(i + 1), liftSu(WALL_HT), true);

        for (let i = 0; i <= n; i++) drawTowerOblique(p, { id: 0, x: pt(i)[0], y: pt(i)[1], r: 9.5, cone: i % 2 === 0, roof: 'slate' });
    } else if (line.kind === 'dock' && look === 'painted') drawDockStanding(p, { id: 0, a, b, w: 6.5 });
    else if (line.kind === 'wall') {
        drawWallRun(p, [a, b]);

        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 70));

        for (let i = 0; i <= n; i++) {
            drawWallTower(p, { id: 0, x: a[0] + ((b[0] - a[0]) * i) / n, y: a[1] + ((b[1] - a[1]) * i) / n, r: 9.5, cone: i % 2 === 0, roof: 'slate' });
        }
    } else if (line.kind === 'road') {
        const P = line.pts.length >= 3 ? catmull(line.pts, 6) : line.pts;

        strokeLine(c, P, line.width + 3, 'rgba(60,40,15,.5)');
        strokeLine(c, P, line.width, line.width > 12 ? '#bfb090' : '#cdb482');
    } else drawDock(p, { id: 0, a, b, w: 6.5 });

    c.restore();
}

/** Ghost of the pending placement into `c` (already in su space) with the green/red footprint outline. */
export function drawSettlementGhost(p: PaintCtx, g: SettlementGhost, look: StampLook = 'schematic'): void {
    const { c } = p;

    if (g.line) return drawLine(c, p, g.line, look);

    if (!g.bundle) return;

    if (look === 'painted') drawBundlePainted(c, p, g.bundle);
    else drawBundle(c, p, g.bundle);

    const col = g.reason ? BAD : OK;

    c.setLineDash([4, 3]);
    c.lineWidth = 1.1;

    for (const f of fpOfItems(g.bundle)) {
        if (f.k === 'k' || f.k === 'd') continue;

        polyPath(c, f.poly);
        c.fillStyle = col.fill;
        c.fill();
        c.strokeStyle = col.stroke;
        c.stroke();
    }

    if (g.bundle.trees.length && !g.bundle.houses.length) {
        for (const t of g.bundle.trees) {
            c.beginPath();
            c.arc(t.x, t.y, t.r + 2, 0, TAU);
            c.strokeStyle = col.stroke;
            c.stroke();
        }
    }

    c.setLineDash([]);
}
