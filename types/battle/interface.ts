import type { HudBlocksOf } from '@/lib/utils/common/hud-layout/types';
import type { WorldBlocks } from '@/types/campaign/world-interface';

export type {
    HudBlockSpec,
    HudPlace,
    HudSize,
    HudViewer,
    HudZone,
} from '@/lib/utils/common/hud-layout/types';

export type HudBlockId =
    | 'hero'
    | 'dock'
    | 'initiative'
    | 'tools'
    | 'palette'
    | 'dm'
    | 'call'
    | 'topbar'
    | 'menu'
    | 'timer'
    | 'party'
    | 'log'
    | 'audio';

export type HudBlocks = HudBlocksOf<HudBlockId>;

export type HudPresetKey = 'standard' | 'moreMap' | 'video';

/** No `blocks` = the screen without a layout */
export interface UiLayout {
    v: 1;
    battle?: { blocks?: HudBlocks; actions?: string[] };
    world?: { blocks?: WorldBlocks };
}

export interface UiLayoutView {
    version: number;
    layout: UiLayout | null;
}

export interface UiLayoutSave {
    baseVersion: number;
    layout: UiLayout | null;
}
