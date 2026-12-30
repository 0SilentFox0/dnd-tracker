import { baseOf, copyOf, isCopy, withCopies } from './copies';
import { blockersOf } from './rect';
import { HUD_MARGIN_MAX, HUD_PADDING_MAX } from './spacing';
import { cleanPlace } from './style';
import type {
    HudBlocksOf,
    HudMargin,
    HudPlace,
    HudRegistry,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from './types';

import { clamp } from '@/lib/utils/common/clamp';

/** null = not possible: foreign zone, block off or locked, or nothing to swap with */
export function planMove<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    z: HudZone
): { blocks: HudBlocksOf<Id>; swap?: Id } | null {
    const place = blocks[id];

    if (!place || place.lock || !registry.blocks[id].zones.includes(z))
        return null;

    const moved: HudPlace = { ...place, z };

    const [other, ...rest] = blockersOf(registry, blocks, id, moved);

    if (!other) return { blocks: { ...blocks, [id]: moved } };

    const theirs = blocks[other];

    if (
        rest.length ||
        !theirs ||
        theirs.lock ||
        !registry.blocks[other].zones.includes(place.z)
    )
        return null;

    const swapped: HudPlace = { ...theirs, z: place.z };

    const next: HudBlocksOf<Id> = { ...blocks, [id]: moved, [other]: swapped };

    if (
        blockersOf(registry, next, id, moved).length ||
        blockersOf(registry, next, other, swapped).length
    )
        return null;

    return { blocks: next, swap: other };
}

/** Each side walks towards the asked size and stops before a neighbour */
export function resizeBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    size: HudSize
): HudBlocksOf<Id> {
    const place = blocks[id];

    if (!place || place.lock) return blocks;

    const { min, max } = registry.blocks[id];

    const at = { ...place };

    for (const side of ['w', 'h'] as const) {
        const target = clamp(size[side], min[side], max[side]);

        const step = Math.sign(target - at[side]);

        while (at[side] !== target) {
            const next = { ...at, [side]: at[side] + step };

            if (step > 0 && blockersOf(registry, blocks, id, next).length)
                break;

            at[side] += step;
        }
    }

    return { ...blocks, [id]: at };
}

/** Without its copy the original is for everyone again; null = it would overlap then */
function dropCopy<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id
): HudBlocksOf<Id> | null {
    const next = { ...blocks };

    delete next[id];

    const origin = baseOf<Id>(id);

    const place = next[origin];

    if (place?.see) {
        const shown: HudPlace = { ...place };

        delete shown.see;

        if (blockersOf(registry, next, origin, shown).length) return null;

        next[origin] = shown;
    }

    return next;
}

/** null = a required or locked block, or no room to switch it on */
export function toggleBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    on: boolean
): HudBlocksOf<Id> | null {
    // a removed copy has no spec: only `duplicateBlock` brings it back
    if (isCopy(id) && !blocks[id]) return on ? null : blocks;

    const spec = registry.blocks[id];

    if (!on) {
        if (spec.required || blocks[id]?.lock) return null;

        return isCopy(id)
            ? dropCopy(registry, blocks, id)
            : { ...blocks, [id]: null };
    }

    if (blocks[id]) return blocks;

    const sizes = [spec.default, spec.min];

    for (const { w, h } of sizes)
        for (const z of spec.zones) {
            const place = { z, w, h };

            if (!blockersOf(registry, blocks, id, place).length)
                return { ...blocks, [id]: place };
        }

    return null;
}

/** The default place, else the default size where the block stands, else nothing changes */
export function resetBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id
): HudBlocksOf<Id> {
    const place = blocks[id];

    if (!place || place.lock) return blocks;

    const { default: base } = registry.blocks[id];

    const own = { ...base, ...(place.see && { see: place.see }) };

    const next = [own, { ...own, z: place.z }].find(
        (at) => !blockersOf(registry, blocks, id, at).length
    );

    return next ? { ...blocks, [id]: next } : blocks;
}

/** The block with `patch` over it; a default value clears the field */
function patched<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    patch: (place: HudPlace) => Partial<HudPlace>
): HudBlocksOf<Id> {
    const place = blocks[id];

    if (!place) return blocks;

    const next = { ...place, ...patch(place) };

    const { z, w, h } = next;

    const clean = cleanPlace(registry.blocks[id], { ...next });

    return { ...blocks, [id]: { z, w, h, ...clean } };
}

const within = (value: number, max: number) =>
    clamp(Math.round(value) || 0, 0, max);

const marginWithin = (m: HudMargin): HudMargin =>
    typeof m === 'number'
        ? within(m, HUD_MARGIN_MAX)
        : (m.map((side) => within(side, HUD_MARGIN_MAX)) as HudMargin);

export const spaceBlock = <Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    { m, p }: { m?: HudMargin; p?: number }
) =>
    patched(registry, blocks, id, () => ({
        ...(m !== undefined && { m: marginWithin(m) }),
        ...(p !== undefined && { p: within(p, HUD_PADDING_MAX) }),
    }));

export const styleBlock = <Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    style: HudStyle
) => patched(registry, blocks, id, ({ s }) => ({ s: { ...s, ...style } }));

export const lockBlock = <Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    on: boolean
) => patched(registry, blocks, id, () => ({ lock: on || undefined }));

/** null = a required block, one without a copy, or it would cover a neighbour */
export function seeBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    see: HudViewer | 'all'
): HudBlocksOf<Id> | null {
    const place = blocks[id];

    const paired = isCopy(id) || !!blocks[copyOf(id)];

    if (!place || !paired || registry.blocks[id].required) return null;

    const next = patched(registry, blocks, id, () => ({
        see: see === 'all' ? undefined : see,
    }));

    const moved = next[id];

    return moved && !blockersOf(registry, next, id, moved).length ? next : null;
}

/** A copy for the DM in the first free zone; null = not allowed, already there, or no room */
export function duplicateBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id
): HudBlocksOf<Id> | null {
    const spec = registry.blocks[id];

    const place = blocks[id];

    const copy = copyOf(id);

    if (!spec.copy || isCopy(id) || !place || blocks[copy]) return null;

    const extended = withCopies(registry, { ...blocks, [copy]: true });

    const all = blocks as HudBlocksOf<typeof copy | Id>;

    for (const { w, h } of [spec.default, spec.min])
        for (const z of spec.zones) {
            const next: HudPlace = {
                z,
                w,
                h,
                ...(place.s && { s: place.s }),
                see: 'dm',
            };

            if (!blockersOf(extended, all, copy, next).length)
                return { ...blocks, [copy]: next };
        }

    return null;
}
