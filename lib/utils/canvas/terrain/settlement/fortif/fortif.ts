import { colorGatehouse, colorWallRun, colorWallTower } from '@/lib/utils/canvas/terrain/settlement/fortif/color';
import { inkGatehouse, inkWallRun, inkWallTower } from '@/lib/utils/canvas/terrain/settlement/fortif/ink';
import type { PaintCtx } from '@/lib/utils/canvas/terrain/settlement/style';
import type { Pt, SGate, STower } from '@/types/maps/terrain';

export function drawWallRun(p: PaintCtx, run: Pt[]): void {
    if (p.st === 'c') colorWallRun(p, run);
    else inkWallRun(p, run);
}

export function drawWallTower(p: PaintCtx, t: STower): void {
    if (p.st === 'c') colorWallTower(p, t);
    else inkWallTower(p, t);
}

export function drawGatehouse(p: PaintCtx, g: SGate): void {
    const length = 24;

    const width = 14;

    const gate = { box: { x: g.x, y: g.y, w: width, h: length + 10, a: g.a }, width, length };

    p.c.save();

    if (p.st === 'c') colorGatehouse(p, g, gate);
    else inkGatehouse(p, gate);

    p.c.restore();
}

export function drawBaileyWall(p: PaintCtx, poly: Pt[]): void {
    drawWallRun(p, [...poly, poly[0]]);
}
