import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export const TILE = 64;

export interface TilePatchEntry {
    mask: number;
    tx: number;
    ty: number;
    before: Uint8ClampedArray;
}

export type TilePatch = TilePatchEntry[];

export interface TileDiffEntry extends TilePatchEntry {
    after: Uint8ClampedArray;
}

export type TileDiff = TileDiffEntry[];

function tileBounds(set: MaskSet, tx: number, ty: number) {
    const x0 = tx * TILE;

    const y0 = ty * TILE;

    return {
        x0,
        y0,
        w: Math.min(TILE, set.w - x0),
        h: Math.min(TILE, set.h - y0),
    };
}

function readTile(set: MaskSet, mask: number, tx: number, ty: number) {
    const { x0, y0, w, h } = tileBounds(set, tx, ty);

    const src = set.data[mask];

    const out = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
        const from = ((y0 + y) * set.w + x0) * 4;

        out.set(src.subarray(from, from + w * 4), y * w * 4);
    }

    return out;
}

function writeTile(
    set: MaskSet,
    mask: number,
    tx: number,
    ty: number,
    pixels: Uint8ClampedArray,
) {
    const { x0, y0, w, h } = tileBounds(set, tx, ty);

    const dst = set.data[mask];

    for (let y = 0; y < h; y++) {
        dst.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), ((y0 + y) * set.w + x0) * 4);
    }
}

// rect is [x0, x1) x [y0, y1); masks default to all; `skip` tiles are not read (already snapshotted in this stroke)
export function snapshotTiles(
    set: MaskSet,
    rect: DirtyRect,
    masks: number[] = set.data.map((_, i) => i),
    skip?: (mask: number, tx: number, ty: number) => boolean,
): TilePatch {
    const tx0 = Math.max(0, Math.floor(rect.x0 / TILE));

    const ty0 = Math.max(0, Math.floor(rect.y0 / TILE));

    const tx1 = Math.min(Math.ceil(set.w / TILE) - 1, Math.floor((rect.x1 - 1) / TILE));

    const ty1 = Math.min(Math.ceil(set.h / TILE) - 1, Math.floor((rect.y1 - 1) / TILE));

    const patch: TilePatch = [];

    for (const mask of masks) {
        if (!set.data[mask]) {
            continue;
        }

        for (let ty = ty0; ty <= ty1; ty++) {
            for (let tx = tx0; tx <= tx1; tx++) {
                if (skip?.(mask, tx, ty)) continue;

                patch.push({ mask, tx, ty, before: readTile(set, mask, tx, ty) });
            }
        }
    }

    return patch;
}

export function finishPatch(set: MaskSet, patch: TilePatch): TileDiff {
    const diff: TileDiff = [];

    for (const entry of patch) {
        const after = readTile(set, entry.mask, entry.tx, entry.ty);

        if (after.some((v, i) => v !== entry.before[i])) {
            diff.push({ ...entry, after });
        }
    }

    return diff;
}

export function applyDiff(set: MaskSet, diff: TileDiff, dir: 'undo' | 'redo') {
    for (const e of diff) {
        writeTile(set, e.mask, e.tx, e.ty, dir === 'undo' ? e.before : e.after);
    }
}

/** What the tiles looked like before one edit: a tile is remembered once, however many writes cross it. */
export function createTileLog(set: MaskSet) {
    const tiles = new Map<string, TilePatchEntry>();

    const keyOf = (mask: number, tx: number, ty: number) => `${mask}:${tx}:${ty}`;

    const known = (mask: number, tx: number, ty: number) => tiles.has(keyOf(mask, tx, ty));

    return {
        remember(area: DirtyRect, masks: number[]) {
            for (const entry of snapshotTiles(set, area, masks, known)) tiles.set(keyOf(entry.mask, entry.tx, entry.ty), entry);
        },
        /** The tiles that differ now. */
        diff: () => finishPatch(set, [...tiles.values()]),
        clear: () => tiles.clear(),
    };
}
