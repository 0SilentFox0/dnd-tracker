import { planMove } from './edit';
import type { HudBlocksOf, HudRegistry, HudZone } from './types';
import { HUD_ZONES } from './zones';

export type ZoneState = 'free' | 'swap' | 'busy' | 'foreign';

/** What each zone would do to the selected block, and who it would swap with */
export function zoneStates<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    id: Id | null
) {
    const zones = {} as Record<HudZone, ZoneState>;

    const swaps: Partial<Record<HudZone, Id>> = {};

    for (const z of Object.keys(HUD_ZONES) as HudZone[]) {
        if (!id || !blocks[id] || !registry.blocks[id].zones.includes(z)) {
            zones[z] = 'foreign';
            continue;
        }

        const plan = planMove(registry, blocks, id, z);

        zones[z] = !plan ? 'busy' : plan.swap ? 'swap' : 'free';

        if (plan?.swap) swaps[z] = plan.swap;
    }

    return { zones, swaps };
}
