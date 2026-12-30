import type { HudPartsBlock } from '@/lib/constants/battle/hud';
import type { HudParts } from '@/lib/utils/common/hud-layout/parts';
import type { HudBlocksOf, HudKey } from '@/lib/utils/common/hud-layout/types';
import type { WorldBlocks } from '@/types/campaign/world-interface';

export type {
    HudBlockSpec,
    HudMargin,
    HudPlace,
    HudSize,
    HudStyle,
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

/** A block or its copy */
export type HudBlockKey = HudKey<HudBlockId>;

export type HudBlocks = HudBlocksOf<HudBlockId>;

export type HudPresetKey = 'standard' | 'moreMap' | 'video';

/** No `blocks` = the screen without a layout */
export interface UiLayout {
    v: 1;
    battle?: {
        blocks?: HudBlocks;
        actions?: string[];
        parts?: HudParts<HudPartsBlock>;
    };
    world?: { blocks?: WorldBlocks };
}

export interface UiLayoutView {
    version: number;
    layout: UiLayout | null;
}

export type UiScreen = 'battle' | 'world';

/** One screen per save; null = that screen goes back to «standard» */
export type UiScreenLayout =
    | { screen: 'battle'; layout: NonNullable<UiLayout['battle']> | null }
    | { screen: 'world'; layout: NonNullable<UiLayout['world']> | null };

export type UiLayoutSave = { baseVersion: number } & UiScreenLayout;
