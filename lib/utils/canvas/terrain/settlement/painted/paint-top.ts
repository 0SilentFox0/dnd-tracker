import { drawCompass, drawTitle } from '@/lib/utils/canvas/terrain/settlement/cartouche';
import { drawStall } from '@/lib/utils/canvas/terrain/settlement/decor';
import { blurInto } from '@/lib/utils/canvas/terrain/settlement/filter';
import { riverCrossings, wallRuns } from '@/lib/utils/canvas/terrain/settlement/fortif';
import { drawGroundFlat } from '@/lib/utils/canvas/terrain/settlement/ground-items';
import { clearRiverCrossings, drawGateRoads, shadowLayers } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { drawBoatStanding, drawDockStanding } from '@/lib/utils/canvas/terrain/settlement/painted/boats';
import { drawBuildingOblique } from '@/lib/utils/canvas/terrain/settlement/painted/building';
import { buildFacades, facadePatterns } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { drawGateOblique, drawTowerOblique, drawWallSegmentOblique } from '@/lib/utils/canvas/terrain/settlement/painted/fortif';
import { drawDecorStanding, drawTreeStanding } from '@/lib/utils/canvas/terrain/settlement/painted/props';
import { type SettlementSprites, SPRITE_FOR } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import { type PaintCtx } from '@/lib/utils/canvas/terrain/settlement/style';
import { liftSu, standingList, WALL_HT } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, SBoat, Settlement } from '@/types/terrain';

/** Cast shadows are stretched to match the raised walls. */
const SHADOW_MUL = 1.25;

export function paintTopPainted(p: PaintCtx, s: Settlement, base: CanvasImageSource, scale: number, origin: Pt = [0, 0], sprites: SettlementSprites | null = null): void {
    const { c } = p;

    const pw = c.canvas.width;

    const ph = c.canvas.height;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, pw, ph);
    c.drawImage(base, 0, 0);
    c.setTransform(scale, 0, 0, scale, -origin[0] * scale, -origin[1] * scale);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    drawGroundFlat(p, s, true);

    for (const d of s.docks) drawDockStanding(p, d);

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

    const boats = s.boats.map((o) => ({ t: 'boat' as const, o, baseY: o.y + o.len * 0.15 }));

    const items = [...standingList(s), ...boats].sort((a, b) => a.baseY - b.baseY);

    const sprite = (cat: string | undefined, o: { id: number; x: number; y: number }, sizeSu: number, a?: number): boolean => {
        if (!cat || !sprites?.has(cat)) return false;

        sprites.draw(c, cat, { x: o.x, y: o.y, sizeSu, a, id: o.id, tint: [255, 255, 255] });

        return true;
    };

    for (const it of items) {
        switch (it.t) {
            case 'boat':
                if (!sprite(SPRITE_FOR.boat(it.o as SBoat), it.o, it.o.len, it.o.a)) drawBoatStanding(p, it.o);

                break;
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
                if (!sprite(SPRITE_FOR.tree[it.o.sp], it.o, it.o.r * 2.4)) drawTreeStanding(p, it.o);

                break;
            case 'decor':
                if (!sprite(SPRITE_FOR.decor[it.o.t], it.o, 14 * (it.o.s || 1))) drawDecorStanding(p, it.o);

                break;
            case 'stall':
                if (!sprite(SPRITE_FOR.stall, it.o, 16)) drawStall(p, it.o);

                break;
        }
    }

    if (p.bare) return;

    drawTitle(p, s.name, s.subtitle, s.w);
    drawCompass(p, s.w - 84, s.h - 84);
}
