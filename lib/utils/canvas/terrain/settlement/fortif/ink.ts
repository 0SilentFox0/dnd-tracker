import { drawCone } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { disc, type GateBox } from '@/lib/utils/canvas/terrain/settlement/fortif/shared';
import { linePath, type PaintCtx, polyPath } from '@/lib/utils/canvas/terrain/settlement/style';
import { offsetLine, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt, STower } from '@/types/maps/terrain';

export function inkWallRun({ c, S }: PaintCtx, run: Pt[]): void {
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'butt';
    linePath(c, run);
    c.strokeStyle = S.ink;
    c.lineWidth = 10.4;
    c.stroke();
    c.strokeStyle = '#f0e4c6';
    c.lineWidth = 7.6;
    c.stroke();

    for (const off of [-3.4, 3.4]) {
        linePath(c, offsetLine(run, off));
        c.setLineDash([2.6, 2.2]);
        c.lineWidth = 2.4;
        c.strokeStyle = S.ink;
        c.stroke();
    }

    c.setLineDash([]);
    linePath(c, run);
    c.lineWidth = 0.8;
    c.strokeStyle = S.ink;
    c.globalAlpha = 0.6;
    c.stroke();
    c.restore();
}

export function inkWallTower(p: PaintCtx, t: STower): void {
    const { c, S } = p;

    const r = t.r;

    disc(c, t, r);
    c.fillStyle = '#f0e4c6';
    c.fill();
    c.strokeStyle = S.ink;
    c.lineWidth = 1.6;
    c.stroke();

    if (t.cone || t.roof) {
        drawCone(p, t.x, t.y, r * 0.78, 'slate');

        return;
    }

    disc(c, t, r - 1.2);
    c.setLineDash([2.4, 2]);
    c.lineWidth = 2.4;
    c.stroke();
    c.setLineDash([]);
}

export function inkGatehouse({ c, S }: PaintCtx, { box: b, width: Wd, length: L }: GateBox): void {
    polyPath(c, rectCorners(b));
    c.fillStyle = '#f0e4c6';
    c.fill();
    c.strokeStyle = S.ink;
    c.lineWidth = 1.6;
    c.stroke();
    polyPath(c, rectCorners({ ...b, w: Wd - 4, h: L - 4 }));
    c.lineWidth = 0.9;
    c.stroke();
}
