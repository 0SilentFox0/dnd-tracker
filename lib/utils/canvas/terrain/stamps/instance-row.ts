import type { AtlasEntry } from '@/lib/utils/canvas/terrain/stamps/atlas';

/** Numbers of one stamp in the instance buffer. */
export const STAMP_STRIDE = 16;

export interface StampRow {
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
    f: number;
    tint: readonly [number, number, number];
    grade: number;
    hue: number;
}

export function writeRow(data: Float32Array, row: number, it: StampRow, e: AtlasEntry, sheet: { w: number; h: number }): void {
    const at = row * STAMP_STRIDE;

    data[at] = it.x;
    data[at + 1] = it.y;
    data[at + 2] = it.w;
    data[at + 3] = it.h;
    data[at + 4] = it.r;
    data[at + 5] = it.f;
    data[at + 6] = it.hue;
    data[at + 8] = e.u0 / sheet.w;
    data[at + 9] = e.v0 / sheet.h;
    data[at + 10] = e.u1 / sheet.w;
    data[at + 11] = e.v1 / sheet.h;
    data[at + 12] = it.tint[0];
    data[at + 13] = it.tint[1];
    data[at + 14] = it.tint[2];
    data[at + 15] = it.grade;
}
