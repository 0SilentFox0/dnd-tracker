import { type GenDraft, keyAt } from './draft';

import { type StampDef, stampDef } from '@/lib/constants/map-art/stamps';
import { UNIT } from '@/lib/utils/battle/grid/layout';
import type { MapArtStamp } from '@/types/maps/battle-map';

export type StampRot = 0 | 90 | 180 | 270;

export const ROTATIONS: readonly StampRot[] = [0, 90, 180, 270];

const rotated = (def: StampDef, rot: StampRot): { cols: number; rows: number } =>
    rot === 90 || rot === 270
        ? { cols: def.rows, rows: def.cols }
        : { cols: def.cols, rows: def.rows };

export function fitsDraft(
    d: GenDraft,
    def: StampDef,
    x: number,
    y: number,
    rot: StampRot = 0
): boolean {
    const { cols, rows } = rotated(def, rot);

    return x >= 0 && y >= 0 && x + cols <= d.cols && y + rows <= d.rows;
}

/** (x, y) is the top-left cell of the footprint after rotation */
export function footprintKeys(
    def: StampDef,
    x: number,
    y: number,
    rot: StampRot = 0
): string[] {
    const { cols, rows } = rotated(def, rot);

    const keys: string[] = [];

    for (let dy = 0; dy < rows; dy++)
        for (let dx = 0; dx < cols; dx++) keys.push(keyAt(x + dx, y + dy));

    return keys;
}

export function makeStamp(
    def: StampDef,
    x: number,
    y: number,
    o: { id: string; rot: StampRot; flip: boolean }
): MapArtStamp {
    const { cols, rows } = rotated(def, o.rot);

    return {
        id: o.id,
        asset: def.id,
        x: (x + cols / 2) * UNIT,
        y: (y + rows / 2) * UNIT,
        rot: o.rot,
        scale: 1,
        flip: o.flip,
        z: 0,
    };
}

/** Cells a generated stamp covers (inverse of makeStamp); [] for an unknown asset. */
export function stampFootprint(s: MapArtStamp): string[] {
    const def = stampDef(s.asset);

    if (!def) return [];

    const rot = s.rot as StampRot;

    const { cols, rows } = rotated(def, rot);

    return footprintKeys(def, Math.round(s.x / UNIT - cols / 2), Math.round(s.y / UNIT - rows / 2), rot);
}
