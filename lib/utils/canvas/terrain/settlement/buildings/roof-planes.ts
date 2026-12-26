import { hash2, hatchPoly, LDIR, type PaintCtx, patMatrix, polyPath, rgb } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox } from '@/lib/utils/terrain/settlement/geometry';
import type { Plane } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, RoofKind, SBuilding, SPart } from '@/types/maps/terrain';

export type Roofed = Pick<SBuilding, 'rk' | 'ox' | 'oy' | 'ps' | 'tint' | 'wear'> & { tintA?: number };

/** Oblique raise in su: eaves rise by `eave`, ridge vertices (local y = 0) by `eave + ridge`. */
export interface RoofLift {
    eave: number;
    ridge: number;
}

/** A roof plane where it is drawn. */
interface Facet {
    outline: Pt[];
    box: ReturnType<typeof bbox>;
    /** Which way it looks. */
    nx: number;
    ny: number;
    /** How much light it gets: above 0 it faces the sun. */
    k: number;
}

function facetOf(part: SPart, pl: Plane, lift?: RoofLift): Facet {
    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    const outline = pl.p.map(([x, y]): Pt => {
        const raise = lift ? lift.eave + (y === 0 ? lift.ridge : 0) : 0;

        return [part.x + x * ca - y * sa, part.y + x * sa + y * ca - raise];
    });

    const nx = pl.n[0] * ca - pl.n[1] * sa;

    const ny = pl.n[0] * sa + pl.n[1] * ca;

    return { outline, box: bbox(outline), nx, ny, k: nx * LDIR[0] + ny * LDIR[1] };
}

/** Fills the box of the facet with a margin of 1 su; the outline is the clip. */
function fillBox(c: CanvasRenderingContext2D, [x0, y0, x1, y1]: Facet['box']): void {
    c.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
}

function shadeToEave(c: CanvasRenderingContext2D, { outline, box, nx, ny }: Facet): void {
    const along = outline.map((q) => q[0] * nx + q[1] * ny);

    const min = Math.min(...along);

    const max = Math.max(...along);

    if (max - min <= 1) return;

    const g = c.createLinearGradient(nx * min, ny * min, nx * max, ny * max);

    g.addColorStop(0, 'rgba(255,240,210,.06)');
    g.addColorStop(0.7, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(10,5,0,.2)');
    c.fillStyle = g;
    fillBox(c, box);
}

function light(c: CanvasRenderingContext2D, { box, k }: Facet): void {
    if (k < 0) {
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = Math.min(0.7, 0.3 + -k * 0.4);
        c.fillStyle = 'rgb(96,94,134)';
        fillBox(c, box);
    } else {
        c.globalCompositeOperation = 'soft-light';
        c.globalAlpha = 0.35 + k * 0.6;
        c.fillStyle = 'rgb(255,236,190)';
        fillBox(c, box);
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = 0.06 + k * 0.14;
        fillBox(c, box);
    }

    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
}

/** A patch of moss or soot. */
function wear(c: CanvasRenderingContext2D, { box }: Facet, part: SPart, pl: Plane, rk: RoofKind): void {
    const w = box[2] - box[0] + 2;

    const h = box[3] - box[1] + 2;

    if (w <= 8 || h <= 8) return;

    const hx = hash2(part.x, part.y, pl.rot);

    const x = box[0] + w * (0.2 + 0.6 * hx);

    const y = box[1] + h * (0.2 + 0.6 * hash2(part.y, part.x, 2));

    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.35);

    const moss = rk !== 'moss' && hx > 0.5;

    g.addColorStop(0, moss ? 'rgba(80,110,50,.34)' : 'rgba(30,20,10,.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    fillBox(c, box);
}

function litEdge(c: CanvasRenderingContext2D, { outline, k }: Facet): void {
    c.save();
    c.strokeStyle = `rgba(255,244,215,${0.12 + k * 0.3})`;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(outline[0][0] - 0.4, outline[0][1] - 0.4);

    for (let i = 1; i < outline.length; i++) c.lineTo(outline[i][0] - 0.4, outline[i][1] - 0.4);

    c.stroke();
    c.restore();
}

export function colorPlane(p: PaintCtx, part: SPart, pl: Plane, b: Roofed, rk: RoofKind, lift?: RoofLift): void {
    const { c } = p;

    const facet = facetOf(part, pl, lift);

    const { outline, box, k } = facet;

    const pat = p.tex.pat[rk];

    polyPath(c, outline);
    c.save();

    if (pat) {
        const sc = b.ps * (rk === 'thatch' ? 1.15 : rk === 'stone' ? 1.5 : 1);

        pat.setTransform(patMatrix(part.x + b.ox, part.y + b.oy - (lift?.eave ?? 0), ((part.a + pl.rot) * 180) / Math.PI, sc));
        c.fillStyle = pat;
    } else {
        c.fillStyle = rgb(p.tex.avg[rk], 0.9 + (k > 0 ? 0.12 : -0.1));
    }

    c.fill();
    c.clip();
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = b.tintA ?? 0.3;
    c.fillStyle = b.tint;
    fillBox(c, box);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    shadeToEave(c, facet);
    light(c, facet);

    if (b.wear) wear(c, facet, part, pl, rk);

    c.restore();
    c.strokeStyle = 'rgba(18,10,4,.5)';
    c.lineWidth = 0.85;
    c.lineJoin = 'round';
    polyPath(c, outline);
    c.stroke();

    if (k > 0.15) litEdge(c, facet);
}

/** Rows of tiles drawn with a pen, denser on the shaded side. */
export function inkPlane({ c, S }: PaintCtx, part: SPart, pl: Plane, rk: RoofKind, lift?: RoofLift): void {
    const { outline, box, nx, ny, k } = facetOf(part, pl, lift);

    const slope = Math.atan2(ny, nx);

    const [x0, y0, x1, y1] = box;

    const r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;

    polyPath(c, outline);
    c.fillStyle = k > 0 ? '#f6edd2' : '#ead9b0';
    c.fill();
    c.save();
    polyPath(c, outline);
    c.clip();
    c.strokeStyle = S.ink;
    c.lineWidth = 0.55;
    c.globalAlpha = rk === 'thatch' ? 0.22 : 0.3;
    c.translate((x0 + x1) / 2, (y0 + y1) / 2);
    c.rotate(slope + Math.PI / 2);
    c.beginPath();

    for (let y = -r; y < r; y += rk === 'thatch' ? 2.6 : 3.4) {
        c.moveTo(-r, y);
        c.lineTo(r, y);
    }

    c.stroke();
    c.restore();

    if (k < -0.05) hatchPoly(c, outline, slope + 0.18, 2.5, S.ink, 0.75, 0.35 + Math.min(0.45, -k * 0.7));
    else if (k < 0.3) hatchPoly(c, outline, slope + 0.18, 4.2, S.ink, 0.6, 0.25);

    c.strokeStyle = S.ink;
    c.lineWidth = 1.1;
    c.lineJoin = 'round';
    polyPath(c, outline);
    c.stroke();
}
