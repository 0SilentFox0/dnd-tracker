import { itemsIn } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { drawBuilding } from '@/lib/utils/canvas/terrain/settlement/buildings/buildings';
import { compassCenter, drawCompass, drawTitle } from '@/lib/utils/canvas/terrain/settlement/cartouche';
import { drawDecorItem, drawStall } from '@/lib/utils/canvas/terrain/settlement/decor';
import { blurInto, SHADOW_SIGMA, shadowCanvases, shadowMargin } from '@/lib/utils/canvas/terrain/settlement/filter';
import { drawBaileyWall, drawGatehouse, drawWallRun, drawWallTower } from '@/lib/utils/canvas/terrain/settlement/fortif/fortif';
import { drawGroundItems, drawUserFortif } from '@/lib/utils/canvas/terrain/settlement/ground/items';
import { drawRoad } from '@/lib/utils/canvas/terrain/settlement/ground/roads';
import { type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawTree } from '@/lib/utils/canvas/terrain/settlement/trees/trees';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import { itemRnd } from '@/lib/utils/terrain/settlement/rng';
import { riverCrossings, wallRuns, wallTowers } from '@/lib/utils/terrain/settlement/walls';
import type { Pt, Settlement } from '@/types/maps/terrain';

export function drawGateRoads(p: PaintCtx, s: Settlement): void {
    const { c, S } = p;

    for (const g of s.gates) {
        c.save();
        c.beginPath();
        c.arc(g.x, g.y, 14, 0, TAU);
        c.clip();
        c.fillStyle = S.street[1];
        c.fillRect(g.x - 20, g.y - 20, 40, 40);

        for (const r of s.roads) drawRoad(p, r, itemRnd(s, 'road', r.id));

        c.restore();
    }
}

export function clearRiverCrossings(p: PaintCtx, s: Settlement): void {
    const { c } = p;

    if (!s.river) return;

    for (const h of riverCrossings(s)) {
        c.save();
        c.beginPath();
        c.arc(h.x, h.y, s.river.w / 2 + 3, 0, TAU);
        c.clip();
        c.clearRect(h.x - 60, h.y - 60, 120, 120);
        c.restore();
    }
}

function drawWallSystem(p: PaintCtx, s: Settlement, runs: Pt[][]): void {
    const { c, st } = p;

    for (const r of runs) drawWallRun(p, r);

    drawGateRoads(p, s);
    clearRiverCrossings(p, s);

    for (const g of s.gates) drawGatehouse(p, g);

    for (const t of wallTowers(s)) {
        c.save();
        c.fillStyle = st === 'c' ? 'rgba(22,14,6,.38)' : 'rgba(69,48,26,.2)';
        c.beginPath();
        c.arc(t.x + 4, t.y + 5.5, t.r + 1, 0, TAU);
        c.fill();
        c.restore();
        drawWallTower(p, t);
    }
}

type Ctx = CanvasRenderingContext2D;

function houseShadows(s: Settlement, sc: Ctx, ac: Ctx, mul: number): void {
    for (const b of s.houses) {
        if (b.kind === 'dome') {
            const r = b.r ?? 17;

            sc.beginPath();
            sc.arc(b.x + 6, b.y + 8, r + 2, 0, TAU);
            sc.fill();
            ac.beginPath();
            ac.arc(b.x, b.y, r + 4, 0, TAU);
            ac.fill();

            continue;
        }

        for (const part of partsOf(b)) {
            const ht = part.ht || b.ht || 1;

            const ox = 5.5 * ht * mul;

            const oy = 7 * ht * mul;

            const pp = rectCorners(part, 1.2);

            const q = pp.map((a): Pt => [a[0] + ox, a[1] + oy]);

            for (let i = 0; i < 4; i++) {
                const j = (i + 1) % 4;

                sc.beginPath();
                sc.moveTo(pp[i][0], pp[i][1]);
                sc.lineTo(pp[j][0], pp[j][1]);
                sc.lineTo(q[j][0], q[j][1]);
                sc.lineTo(q[i][0], q[i][1]);
                sc.closePath();
                sc.fill();
            }

            polyPath(sc, q);
            sc.fill();
            polyPath(ac, rectCorners(part, 1.6));
            ac.fill();
        }

        for (const pr of b.post ?? []) {
            if (pr.t === 'apse') {
                sc.beginPath();
                sc.arc(pr.x + 5, pr.y + 7, pr.r, 0, TAU);
                sc.fill();
            }
        }
    }
}

/** Towers, stalls, trees and windmills. */
function propShadows(s: Settlement, sc: Ctx): void {
    for (const t of s.towers.concat(s.utowers)) {
        sc.beginPath();
        sc.arc(t.x + 4, t.y + 5.5, t.r + 1, 0, TAU);
        sc.fill();
    }

    for (const t of s.stalls) {
        polyPath(sc, rectCorners({ ...t, x: t.x + 3, y: t.y + 4 }));
        sc.fill();
    }

    for (const t of s.trees) {
        const k = t.sp === 'pine' ? 1.2 : 1;

        sc.beginPath();
        sc.ellipse(t.x + t.r * 0.55 * k, t.y + t.r * 0.7 * k, t.r * 0.95, t.r * 0.8, 0, 0, TAU);
        sc.fill();
    }

    for (const d of s.decor) {
        if (d.t !== 'windmill') continue;

        const k = d.s || 1;

        sc.beginPath();
        sc.ellipse(d.x + 5 * k, d.y + 7 * k, 12 * k, 10 * k, 0, 0, TAU);
        sc.fill();
    }
}

function wallShadows(s: Settlement, sc: Ctx, runs: Pt[][]): void {
    if (runs.length) {
        sc.strokeStyle = sc.fillStyle;
        sc.lineWidth = 11;
        sc.lineJoin = 'round';

        for (const r of runs) {
            sc.beginPath();
            r.forEach((q, i) => (i ? sc.lineTo(q[0] + 5, q[1] + 6.5) : sc.moveTo(q[0] + 5, q[1] + 6.5)));
            sc.stroke();
        }
    }

    if (s.castle) {
        sc.strokeStyle = sc.fillStyle;
        sc.lineWidth = 9;
        sc.beginPath();
        s.castle.poly.forEach((q, i) => (i ? sc.lineTo(q[0] + 4, q[1] + 5) : sc.moveTo(q[0] + 4, q[1] + 5)));
        sc.closePath();
        sc.stroke();
    }

    for (const w of s.uwalls) {
        sc.strokeStyle = sc.fillStyle;
        sc.lineWidth = 10;
        sc.lineJoin = 'round';
        sc.beginPath();
        w.run.forEach((q, i) => (i ? sc.lineTo(q[0] + 4.5, q[1] + 6) : sc.moveTo(q[0] + 4.5, q[1] + 6)));
        sc.stroke();
    }
}

/** `mul` stretches cast shadows (the painted look has taller walls). */
export function shadowLayers(p: PaintCtx, s: Settlement, sc: Ctx, ac: Ctx, runs: Pt[][], mul = 1): void {
    const { st } = p;

    sc.fillStyle = st === 'c' ? 'rgba(22,14,6,.36)' : 'rgba(69,48,26,.2)';
    ac.fillStyle = st === 'c' ? 'rgba(12,6,0,.5)' : 'rgba(69,48,26,.2)';

    houseShadows(s, sc, ac, mul);
    propShadows(s, sc);
    wallShadows(s, sc, runs);
}

/** The ground on the canvas, ready for what stands on it. */
export function startTop({ c }: PaintCtx, base: CanvasImageSource, scale: number, origin: Pt): void {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.drawImage(base, 0, 0);
    c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
    c.lineCap = 'round';
    c.lineJoin = 'round';
}

/** The blur of a part has to see the shadows around it: their canvases are wider than the part. */
export function castShadows(p: PaintCtx, s: Settlement, runs: Pt[][], scale: number, origin: Pt, mul = 1): void {
    const { c } = p;

    const margin = p.area ? shadowMargin(scale) : 0;

    const [shA, shB] = shadowCanvases(p, c.canvas.width + 2 * margin, c.canvas.height + 2 * margin);

    const sc = shA.getContext('2d')!;

    const ac = shB.getContext('2d')!;

    for (const k of [sc, ac]) k.setTransform(scale, 0, 0, scale, margin - origin[0] * scale, margin - origin[1] * scale);

    shadowLayers(p, s, sc, ac, runs, mul);
    blurInto(c, shB, SHADOW_SIGMA.contact * scale, 0.38, margin);
    blurInto(c, shA, SHADOW_SIGMA.cast * scale, 1, margin);
}

export function paintTop(p: PaintCtx, whole: Settlement, base: CanvasImageSource, scale: number, origin: Pt = [0, 0]): void {
    const s = itemsIn(whole, p.area);

    startTop(p, base, scale, origin);
    drawGroundItems(p, s);

    const runs = wallRuns(s);

    castShadows(p, s, runs, scale, origin);

    if (s.castle) drawBaileyWall(p, s.castle.poly);

    for (const b of s.houses.slice().sort((a, d) => a.y - d.y)) drawBuilding(p, b);

    for (const d of s.decor) if (d.t === 'windmill') drawDecorItem(p, d);

    for (const t of s.stalls) drawStall(p, t);

    for (const t of s.towers) if (t.castle) drawWallTower(p, t);

    if (s.wallPoly && s.opts.wall) drawWallSystem(p, s, runs);

    drawUserFortif(p, s);

    for (const t of s.trees.slice().sort((a, d) => a.y - d.y)) drawTree(p, t);

    if (p.bare) return;

    drawTitle(p, s.name, s.subtitle, s.w);
    drawCompass(p, ...compassCenter(s.h));
}
