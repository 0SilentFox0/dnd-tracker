import type { RoofLift } from '@/lib/utils/canvas/terrain/settlement/buildings/roof-planes';
import { drawApse, drawRoofPart } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { drawTopFace,drawWallFaces } from '@/lib/utils/canvas/terrain/settlement/painted/box';
import { facadeFor,type FacadeKind } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { drawConeOblique } from '@/lib/utils/canvas/terrain/settlement/painted/fortif';
import { hash2, type PaintCtx, patMatrix, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { liftSu, roofRiseSu } from '@/lib/utils/terrain/settlement/oblique';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, SBuilding, SPart } from '@/types/maps/terrain';

const ROOF_ACCENTS = ['#3f86a6', '#2f9a8c', '#b8392b', '#d89a2a', '#6a4aa0', '#4f8f3a'];

/** Painted roofs mix in saturated tints (blue, teal, red, ochre) for about half of the houses. */
export function roofTint(b: SBuilding): { tint: string; tintA: number } {
    if (b.kind !== 'house' || hash2(b.id, b.x, 9) > 0.5) return { tint: b.tint, tintA: 0.3 };

    return { tint: ROOF_ACCENTS[Math.floor(hash2(b.y, b.id, 4) * ROOF_ACCENTS.length)], tintA: 0.52 };
}

function drawChimneyOblique(p: PaintCtx, b: SBuilding, part: SPart, dy: number, sign: [1 | -1, 1 | -1] = b.chimS): void {
    const { c } = p;

    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    const lx = sign[0] * part.w * 0.27;

    const ly = sign[1] * part.h * 0.2;

    const x = part.x + lx * ca - ly * sa;

    const y = part.y + lx * sa + ly * ca;

    const k = b.chimBig ? 1.5 : 1;

    const w = 3.6 * k;

    const h = 5.2 * k;

    c.save();
    c.fillStyle = '#7d7567';
    c.fillRect(x - w / 2, y - dy - h, w, h);
    c.fillStyle = '#a39b8a';
    c.fillRect(x - w / 2, y - dy - h, w, 1);
    c.fillStyle = '#2a2018';
    c.fillRect(x - w / 2 + 0.7, y - dy - h - 0.2, w - 1.4, 0.9);
    c.strokeStyle = 'rgba(30,24,16,.85)';
    c.lineWidth = 0.6;
    c.strokeRect(x - w / 2, y - dy - h, w, h);
    c.restore();
}

function drawDomeOblique(p: PaintCtx, b: SBuilding, fac: Record<FacadeKind, CanvasPattern>): void {
    const { c } = p;

    const r = b.r ?? 17;

    const H = liftSu(b.ht || 1) * 0.6;

    c.save();
    c.beginPath();
    c.moveTo(b.x - r, b.y);
    c.lineTo(b.x - r, b.y - H);
    c.lineTo(b.x + r, b.y - H);
    c.lineTo(b.x + r, b.y);
    c.arc(b.x, b.y, r, 0, Math.PI, false);
    c.closePath();
    c.fillStyle = fac.stone;
    c.fill();

    const g = c.createLinearGradient(b.x - r, 0, b.x + r, 0);

    g.addColorStop(0, 'rgba(255,238,190,.25)');
    g.addColorStop(1, 'rgba(28,18,44,.45)');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(28,16,6,.75)';
    c.lineWidth = 1;
    c.stroke();
    c.restore();

    c.save();
    c.beginPath();
    c.ellipse(b.x, b.y - H, r, r, 0, Math.PI, TAU);
    c.lineTo(b.x + r, b.y - H);
    c.closePath();

    const pat = p.tex.pat.lead;

    pat?.setTransform(patMatrix(b.x, b.y, 0, 0.12));
    c.fillStyle = pat ?? '#5d8a86';
    c.fill();

    const g2 = c.createRadialGradient(b.x - r * 0.4, b.y - H - r * 0.55, 1, b.x, b.y - H - r * 0.3, r * 1.1);

    g2.addColorStop(0, 'rgba(255,250,220,.6)');
    g2.addColorStop(0.5, 'rgba(255,255,255,0)');
    g2.addColorStop(1, 'rgba(10,20,30,.5)');
    c.fillStyle = g2;
    c.fill();
    c.strokeStyle = 'rgba(10,30,30,.8)';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#d9c27a';
    c.beginPath();
    c.arc(b.x, b.y - H - r, 2.2, 0, TAU);
    c.fill();
    c.restore();
}

function drawKeepOblique(p: PaintCtx, b: SBuilding, fac: Record<FacadeKind, CanvasPattern>): void {
    const H = liftSu(b.ht || 2.4);

    const corners = rectCorners(b);

    drawWallFaces(p, corners, H, { fill: fac.stone, facade: 'stone', kind: 'keep', seed: b.id, openings: true });
    drawTopFace(p, corners, H, '#9b9482');

    const inner = { ...b, w: b.w - 14, h: b.h - 14, hip: true, rk: 'slate' as const };

    drawRoofPart(p, inner, { ...b, rk: 'slate' }, { eave: H, ridge: roofRiseSu(inner) });

    for (const q of rectCorners(b, -2)) drawConeOblique(p, q[0], q[1], 6.2, H * 1.05, 13, 'slate');
}

export function drawBuildingOblique(p: PaintCtx, b: SBuilding, fac: Record<FacadeKind, CanvasPattern>): void {
    if (b.kind === 'dome') return drawDomeOblique(p, b, fac);

    if (b.kind === 'keep') return drawKeepOblique(p, b, fac);

    const f = facadeFor(b);

    const roofed = { ...b, ...roofTint(b) };

    for (const q of b.pre ?? []) {
        if (q.t === 'butt') drawWallFaces(p, rectCorners(q), liftSu(0.9), { fill: fac.stone, facade: 'stone', kind: 'church', seed: b.id, openings: false });
    }

    const parts = partsOf(b)
        .slice()
        .sort((a, d) => a.y - d.y);

    parts.forEach((part, i) => {
        const ht = part.ht || b.ht || 1;

        const H = liftSu(ht);

        const rise = roofRiseSu(part);

        const gabled = !part.hip && !part.pyr && !part.cut;

        const ridge: Pt = [Math.cos(part.a), Math.sin(part.a)];

        drawWallFaces(p, rectCorners(part), H, { fill: fac[f], facade: f, kind: b.kind, seed: b.id * 7 + i, openings: ht <= 3, gable: gabled || part.cut ? { ridge, rise } : undefined });

        const lift: RoofLift = { eave: H, ridge: rise };

        drawRoofPart(p, part, roofed, lift);

        if (i === 0 && !b.parts && b.chim) {
            drawChimneyOblique(p, b, part, H + rise * 0.55);

            if (b.chim2) drawChimneyOblique(p, b, part, H + rise * 0.55, [-b.chimS[0] as 1 | -1, -b.chimS[1] as 1 | -1]);
        }
    });

    for (const q of b.post ?? []) {
        const H = liftSu(b.ht || 1);

        if (q.t === 'cone') drawConeOblique(p, q.x, q.y, q.r, H * 1.2, q.r * 2, q.rk);
        else drawApseOblique(p, q, H);
    }
}

function drawApseOblique(p: PaintCtx, ap: { x: number; y: number; a: number; r: number; rk: SBuilding['rk'] }, H: number): void {
    const { c } = p;

    c.save();
    c.translate(0, -H * 0.85);
    drawApse(p, ap);
    c.restore();
}
