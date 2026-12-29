import { planMove, resizeBlock } from './edit';
import { blockersOf } from './rect';
import { resolveHud } from './resolve';
import type {
    HudBlocksOf,
    HudRegistry,
    HudSize,
    HudViewer,
    HudZone,
} from './types';

/** Why an edit did not happen; the screen translates it */
export type HudRefusal<Key extends string = string> =
    /** `copyKept`: without the copy the original would cover a neighbour */
    | { reason: 'locked' | 'zone' | 'noFit' | 'required'; name: Key }
    /** turning on, duplicating and «who sees it» */
    | {
          reason: 'noRoom' | 'noCopy' | 'hasCopy' | 'off' | 'seeBlocked';
          name: Key;
      }
    | { reason: 'busy'; names: Key[] }
    | { reason: 'max' | 'min'; px: number }
    | { reason: 'copyKept' | 'noZone' | 'noSelection' };

/** The blocks a refusal is about, to be outlined */
export const blamedBy = <Key extends string>(
    refusal: HudRefusal<Key>
): Key[] => {
    if (refusal.reason === 'busy') return refusal.names;

    return refusal.reason === 'locked' ? [refusal.name] : [];
};

/** null = the move is possible */
export function moveRefusal<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    z: HudZone
): HudRefusal<Id> | null {
    if (planMove(registry, blocks, id, z)) return null;

    const place = blocks[id];

    if (!place || !registry.blocks[id].zones.includes(z))
        return { reason: 'zone', name: id };

    if (place.lock) return { reason: 'locked', name: id };

    const names = blockersOf(registry, blocks, id, { ...place, z });

    if (names.length === 1 && blocks[names[0]]?.lock)
        return { reason: 'locked', name: names[0] };

    return names.length
        ? { reason: 'busy', names }
        : { reason: 'noFit', name: id };
}

/** A resize to `asked` cells: the blocks to keep and why the block came out another size */
export function askSize<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    asked: Partial<HudSize>,
    viewer: HudViewer,
    box: HudSize
): { blocks: HudBlocksOf<Id>; refusal: HudRefusal<Id> | null } {
    const place = blocks[id];

    if (!place) return { blocks, refusal: null };

    if (place.lock)
        return { blocks, refusal: { reason: 'locked', name: id } };

    const next = resizeBlock(registry, blocks, id, {
        w: place.w,
        h: place.h,
        ...asked,
    });

    const before = resolveHud(registry, blocks, viewer, box)?.placed[id];

    const after = resolveHud(registry, next, viewer, box)?.placed[id];

    const side = (['w', 'h'] as const).find(
        (s) =>
            asked[s] !== undefined && !!after && asked[s] !== after.cells[s]
    );

    if (!side || !after) return { blocks: next, refusal: null };

    const got = after.cells[side];

    const px = Math.round(after.px[side]);

    // a change that shows nothing is not stored
    const kept =
        before?.cells.w === after.cells.w && before.cells.h === after.cells.h
            ? blocks
            : next;

    if ((asked[side] as number) < got)
        return { blocks: kept, refusal: { reason: 'min', px } };

    const wider = { ...(next[id] ?? place), [side]: got + 1 };

    const names =
        got < registry.blocks[id].max[side]
            ? blockersOf(registry, next, id, wider)
            : [];

    return {
        blocks: kept,
        refusal: names.length
            ? { reason: 'busy', names }
            : { reason: 'max', px },
    };
}
