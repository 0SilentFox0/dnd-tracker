import { drawCompass, drawTitle } from '@/lib/utils/canvas/terrain/settlement/cartouche';
import { drawDecorItem,drawStall } from '@/lib/utils/canvas/terrain/settlement/decor';
import { blurInto } from '@/lib/utils/canvas/terrain/settlement/filter';
import { riverCrossings, wallRuns } from '@/lib/utils/canvas/terrain/settlement/fortif';
import { drawGroundFlat } from '@/lib/utils/canvas/terrain/settlement/ground-items';
import { clearRiverCrossings, drawGateRoads, shadowLayers } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { drawBuildingOblique } from '@/lib/utils/canvas/terrain/settlement/painted/building';
import { buildFacades, facadePatterns } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { drawGateOblique, drawTowerOblique, drawWallSegmentOblique } from '@/lib/utils/canvas/terrain/settlement/painted/fortif';
import { type PaintCtx } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawTree } from '@/lib/utils/canvas/terrain/settlement/trees';
import { liftSu, standingList, WALL_HT } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, SDecor, Settlement, STree } from '@/types/terrain';

/** Cast shadows are stretched to match the raised walls. */
const SHADOW_MUL = 1.25;

function drawTreeOblique(p: PaintCtx, t: STree): void {
    const { c } = p;

    const lift = t.r * 0.8;

    c.save();
    c.fillStyle = '#5a3a1e';
    c.strokeStyle = 'rgba(20,10,4,.7)';
    c.lineWidth = 0.7;
    c.fillRect(t.x - 1.3, t.y - lift, 2.6, lift + 0.6);
    c.strokeRect(t.x - 1.3, t.y - lift, 2.6, lift + 0.6);
    c.translate(0, -lift);
    drawTree(p, t);
    c.restore();
}

function drawDecorOblique(p: PaintCtx, d: SDecor): void {
    if (d.t !== 'windmill') return drawDecorItem(p, d);

    const { c } = p;

    const k = d.s || 1;

    drawTowerOblique(p, { id: d.id, x: d.x, y: d.y, r: 7 * k });
    c.save();
    c.translate(0, -liftSu(2.2));
    drawDecorItem(p, d);
    c.restore();
}

export function paintTopPainted(p: PaintCtx, s: Settlement, base: CanvasImageSource, scale: number, origin: Pt = [0, 0]): void {
    const { c } = p;

    const pw = c.canvas.width;

    const ph = c.canvas.height;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, pw, ph);
    c.drawImage(base, 0, 0);
    c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    drawGroundFlat(p, s);

    const walled = !!(s.wallPoly && s.opts.wall);

    const runs = wallRuns(s);

    const shA = p.createCanvas(pw, ph);

    const shB = p.createCanvas(pw, ph);

    const sc = shA.getContext('2d') as CanvasRenderingContext2D;

    const ac = shB.getContext('2d') as CanvasRenderingContext2D;

    for (const k of [sc, ac]) k.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);

    shadowLayers(p, s, sc, ac, runs, SHADOW_MUL);
    blurInto(c, shB, 2.6 * scale, 0.38);
    blurInto(c, shA, 1.8 * scale, 1);

    if (walled) {
        drawGateRoads(p, s);
        clearRiverCrossings(p, s);
    }

    const fac = facadePatterns(c, buildFacades(p.createCanvas));

    const crossings = walled && s.river ? riverCrossings(s) : [];

    const riverHalf = (s.river?.w ?? 0) / 2 + 3;

    const wallH = liftSu(WALL_HT);

    for (const it of standingList(s)) {
        switch (it.t) {
            case 'house':
                drawBuildingOblique(p, it.o, fac);
                break;
            case 'tower':
                drawTowerOblique(p, it.o);
                break;
            case 'wall': {
                const mx = (it.a[0] + it.b[0]) / 2;

                const my = (it.a[1] + it.b[1]) / 2;

                if (!crossings.some((h) => Math.hypot(h.x - mx, h.y - my) < riverHalf)) drawWallSegmentOblique(p, it.a, it.b, wallH, true);

                break;
            }

            case 'gate':
                drawGateOblique(p, it.o, fac.stone);
                break;
            case 'tree':
                drawTreeOblique(p, it.o);
                break;
            case 'decor':
                drawDecorOblique(p, it.o);
                break;
            case 'stall':
                drawStall(p, it.o);
                break;
        }
    }

    if (p.bare) return;

    drawTitle(p, s.name, s.subtitle, s.w);
    drawCompass(p, s.w - 84, s.h - 84);
}
