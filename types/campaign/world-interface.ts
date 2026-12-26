import type { HudBlocksOf } from '@/lib/utils/common/hud-layout/types';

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

export type WorldBlocks = HudBlocksOf<WorldBlockId>;

export type WorldPresetKey = 'standard' | 'moreMap';
