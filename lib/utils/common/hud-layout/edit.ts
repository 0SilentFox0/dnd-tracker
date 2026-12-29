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

/** null = a required or locked block, or no room to switch it on */
export function toggleBlock<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id,
    on: boolean
): HudBlocksOf<Id> | null {
    const spec = registry.blocks[id];

    if (!on)
        return spec.required || blocks[id]?.lock
            ? null
            : { ...blocks, [id]: null };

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

    const next = [base, { ...base, z: place.z }].find(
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
