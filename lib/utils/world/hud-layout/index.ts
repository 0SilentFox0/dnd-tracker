import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import {
    createHudLayout,
    type ResolvedHudOf,
} from '@/lib/utils/common/hud-layout';
import { hudPlace as at } from '@/lib/utils/common/hud-layout/zones';
import type {
    WorldBlockKey,
    WorldBlocks,
} from '@/types/campaign/world-interface';

export const worldHud = createHudLayout(WORLD_HUD);

export type ResolvedWorldHud = ResolvedHudOf<WorldBlockKey>;

/** «Standard» stores nothing */
export const WORLD_PRESETS: Record<'moreMap', WorldBlocks> = {
    moreMap: {
        ...worldHud.defaults,
        places: at('l1', 7, 7),
        work: at('r1', 8, 9),
        crumbs: at('tc', 8, 1),
        legend: null,
    },
};
