import { planMove } from './edit';
import { orderTiles } from './validate';

import {
    HUD_BLOCKS,
    HUD_ZONES,
    ORDERABLE_ACTIONS,
} from '@/lib/constants/battle/hud';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type {
    HudBlockId,
    HudBlocks,
    HudZone,
    UiLayout,
} from '@/types/battle/interface';

export type ZoneState = 'free' | 'swap' | 'busy' | 'foreign';

export interface LayoutDraft {
    /** null = the standard screen, nothing about the blocks is stored */
    blocks: HudBlocks | null;
    actions: readonly string[];
}

export const orderedActions = (order?: readonly string[]) =>
    orderTiles(
        ORDERABLE_ACTIONS.map((id) => ({ id })),
        order
    ).map(({ id }) => id);

export const draftOf = (layout: UiLayout | null): LayoutDraft => ({
    blocks: layout?.battle?.blocks ?? null,
    actions: orderedActions(layout?.battle?.actions),
});

export function layoutOf({ blocks, actions }: LayoutDraft): UiLayout | null {
    const reordered = !jsonEqual(actions, ORDERABLE_ACTIONS);

    if (!blocks && !reordered) return null;

    return {
        v: 1,
        battle: {
            ...(blocks && { blocks }),
            ...(reordered && { actions: [...actions] }),
        },
    };
}

/** What each zone would do to the selected block, and who it would swap with */
export function zoneStates(blocks: HudBlocks, id: HudBlockId | null) {
    const zones = {} as Record<HudZone, ZoneState>;

    const swaps: Partial<Record<HudZone, HudBlockId>> = {};

    for (const z of Object.keys(HUD_ZONES) as HudZone[]) {
        if (!id || !blocks[id] || !HUD_BLOCKS[id].zones.includes(z)) {
            zones[z] = 'foreign';
            continue;
        }

        const plan = planMove(blocks, id, z);

        zones[z] = !plan ? 'busy' : plan.swap ? 'swap' : 'free';

        if (plan?.swap) swaps[z] = plan.swap;
    }

    return { zones, swaps };
}
