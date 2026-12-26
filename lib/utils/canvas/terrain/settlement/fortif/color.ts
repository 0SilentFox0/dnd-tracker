import { drawCone } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { disc, type GateBox } from '@/lib/utils/canvas/terrain/settlement/fortif/shared';
import { LDIR, linePath, type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { offsetLine, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, SGate, STower } from '@/types/maps/terrain';

export function colorWallRun({ c }: PaintCtx, run: Pt[]): void {
    const base = (w: number, col: string, dx = 0, dy = 0) => {
        c.save();
        c.translate(dx, dy);
        c.lineJoin = 'round';
        c.lineCap = 'butt';
        linePath(c, run);
        c.lineWidth = w;
        c.strokeStyle = col;
        c.stroke();
        c.restore();
    };

    base(11.6, '#2b2621', 1.5, 2.5);
    base(10.2, '#6f685c', 1.3, 2.2);
    base(10, '#2b2621');
    base(8.6, '#c0b9a6');
    base(8.6, 'rgba(120,112,96,.28)');
    c.save();
    c.lineCap = 'butt';
    linePath(c, run);
    c.lineWidth = 3.6;
    c.strokeStyle = '#a39c89';
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(60,52,42,.45)';
    c.stroke();
    linePath(c, run);
    c.lineWidth = 8.6;
    c.strokeStyle = 'rgba(70,60,48,.16)';
    c.setLineDash([2, 6.5]);
    c.stroke();
    c.restore();

    for (const off of [-3.7, 3.7]) {
        c.save();
        c.lineCap = 'butt';
        linePath(c, offsetLine(run, off));
        c.setLineDash([2.7, 2.1]);
        c.lineWidth = 3;
        c.strokeStyle = '#2b2621';
        c.stroke();
        c.lineWidth = 1.8;
        c.strokeStyle = off < 0 ? '#e3ddca' : '#c9c2ae';
        c.stroke();
        c.restore();
    }

    c.save();
    linePath(c, run);
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(240,235,220,.5)';
    c.translate(-1.5, -1.8);
    c.setLineDash([]);
    c.stroke();
    c.restore();
}

export function colorWallTower(p: PaintCtx, t: STower): void {
    const { c } = p;

    const r = t.r;

    disc(c, t, r + 1.6);
    c.fillStyle = '#2a251f';
    c.fill();

    const g = c.createRadialGradient(t.x - r * 0.4, t.y - r * 0.45, 1, t.x, t.y, r);

    g.addColorStop(0, '#d9d2c0');
    g.addColorStop(1, '#8b8373');
    disc(c, t, r);
    c.fillStyle = g;
    c.fill();

    if (t.cone || t.roof) {
        drawCone(p, t.x, t.y, r * 0.8, t.roof === 'terra' ? 'terracotta' : 'slate');

        return;
    }

    disc(c, t, r - 1);
    c.save();
    c.setLineDash([2.4, 2]);
    c.lineWidth = 3;
    c.strokeStyle = '#2a251f';
    c.stroke();
    c.lineWidth = 1.8;
    c.strokeStyle = '#dcd5c2';
    c.stroke();
    c.restore();
    disc(c, t, r - 3.6);
    c.fillStyle = '#a49c8a';
    c.fill();
    c.strokeStyle = 'rgba(30,25,20,.55)';
    c.lineWidth = 1;
    c.stroke();
    disc(c, t, r * 0.35);
    c.fillStyle = '#8c8575';
    c.fill();
}

export function colorGatehouse({ c }: PaintCtx, g: SGate, { box: b, width: Wd, length: L }: GateBox): void {
    polyPath(c, rectCorners(b));
    c.fillStyle = '#bbb4a2';
    c.fill();
    c.strokeStyle = '#2b2621';
    c.lineWidth = 1.4;
    c.stroke();
    polyPath(c, rectCorners(b, -1.5));
    c.setLineDash([2.5, 2]);
    c.lineWidth = 3;
    c.strokeStyle = '#2b2621';
    c.stroke();
    c.lineWidth = 1.8;
    c.strokeStyle = '#e0dac8';
    c.stroke();
    c.setLineDash([]);

    const ca = Math.cos(g.a);

    const sa = Math.sin(g.a);

    for (const sd of [-1, 1]) {
        c.fillStyle = 'rgba(10,5,0,.55)';
        c.beginPath();
        c.arc(g.x + ca * sd * (Wd / 2), g.y + sa * sd * (Wd / 2), 3.6, 0, TAU);
        c.fill();
    }

    polyPath(c, rectCorners({ ...b, w: Wd - 4, h: L - 4 }));
    c.fillStyle = '#4d5a6d';
    c.fill();
    c.strokeStyle = 'rgba(20,16,12,.7)';
    c.lineWidth = 0.8;
    c.stroke();

    const half = (Wd - 4) / 4;

    const lit = ca * LDIR[0] + sa * LDIR[1] >= 0 ? 1 : -1;

    polyPath(c, rectCorners({ x: g.x + ca * lit * half, y: g.y + sa * lit * half, w: half * 2, h: L - 4, a: g.a }));
    c.fillStyle = '#6d7c92';
    c.fill();
    c.stroke();
}
