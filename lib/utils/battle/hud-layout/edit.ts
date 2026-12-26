import { blockersOf } from './rect';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    HudBlockId,
    HudBlocks,
    HudPlace,
    HudSize,
    HudZone,
} from '@/types/battle/interface';

/** null = not possible: foreign zone, block off, or nothing to swap with */
export function planMove(
    blocks: HudBlocks,
    id: HudBlockId,
    z: HudZone
): { blocks: HudBlocks; swap?: HudBlockId } | null {
    const place = blocks[id];

    if (!place || !HUD_BLOCKS[id].zones.includes(z)) return null;

    const moved: HudPlace = { ...place, z };

    const [other, ...rest] = blockersOf(blocks, id, moved);

    if (!other) return { blocks: { ...blocks, [id]: moved } };

    const theirs = blocks[other];

    if (rest.length || !theirs || !HUD_BLOCKS[other].zones.includes(place.z))
        return null;

    const swapped: HudPlace = { ...theirs, z: place.z };

    const next: HudBlocks = { ...blocks, [id]: moved, [other]: swapped };

    if (
        blockersOf(next, id, moved).length ||
        blockersOf(next, other, swapped).length
    )
        return null;

    return { blocks: next, swap: other };
}

/** Each side walks towards the asked size and stops before a neighbour */
export function resizeBlock(
    blocks: HudBlocks,
    id: HudBlockId,
    size: HudSize
): HudBlocks {
    const place = blocks[id];

    if (!place) return blocks;

    const { min, max } = HUD_BLOCKS[id];

    const at = { ...place };

    for (const side of ['w', 'h'] as const) {
        const target = clamp(size[side], min[side], max[side]);

        const step = Math.sign(target - at[side]);

        while (at[side] !== target) {
            const next = { ...at, [side]: at[side] + step };

            if (step > 0 && blockersOf(blocks, id, next).length) break;

            at[side] += step;
        }
    }

    return { ...blocks, [id]: at };
}

/** null = a required block, or no room to switch it on */
export function toggleBlock(
    blocks: HudBlocks,
    id: HudBlockId,
    on: boolean
): HudBlocks | null {
    const spec = HUD_BLOCKS[id];

    if (!on) return spec.required ? null : { ...blocks, [id]: null };

    if (blocks[id]) return blocks;

    const sizes = [spec.default, spec.min];

    for (const { w, h } of sizes)
        for (const z of spec.zones) {
            const place = { z, w, h };

            if (!blockersOf(blocks, id, place).length)
                return { ...blocks, [id]: place };
        }

    return null;
}
