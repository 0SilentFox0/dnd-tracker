import type { HudBlocksOf, HudKey } from '@/lib/utils/common/hud-layout/types';

export type WorldBlockId =
    | 'view'
    | 'tools'
    | 'crumbs'
    | 'places'
    | 'work'
    | 'zoom'
    | 'call'
    | 'filters'
    | 'legend';

/** A block or its copy */
export type WorldBlockKey = HudKey<WorldBlockId>;

export type WorldBlocks = HudBlocksOf<WorldBlockId>;

export type WorldPresetKey = 'standard' | 'moreMap';
