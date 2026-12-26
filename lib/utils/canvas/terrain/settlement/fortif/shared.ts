import { type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import type { STower } from '@/types/maps/terrain';

export const disc = (c: PaintCtx['c'], t: STower, rad: number) => {
    c.beginPath();
    c.arc(t.x, t.y, rad, 0, TAU);
};

export interface GateBox {
    box: Parameters<typeof rectCorners>[0];
    width: number;
    length: number;
}
