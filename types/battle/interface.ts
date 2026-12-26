export type HudZone =
    | 'tl'
    | 'tl2'
    | 'tc'
    | 'tr2'
    | 'tr'
    | 't2'
    | 'l1'
    | 'l2'
    | 'l3'
    | 'li'
    | 'r1'
    | 'r2'
    | 'r3'
    | 'ri'
    | 'b2'
    | 'bl'
    | 'bl2'
    | 'bc'
    | 'br2'
    | 'br';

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

export interface HudSize {
    w: number;
    h: number;
}

export interface HudPlace extends HudSize {
    z: HudZone;
}

/** null = switched off, absent = unknown to the stored save */
export type HudBlocks = Partial<Record<HudBlockId, HudPlace | null>>;

export type HudPresetKey = 'standard' | 'moreMap' | 'video';

/** No `blocks` = the screen without a layout */
export interface UiLayout {
    v: 1;
    battle?: { blocks?: HudBlocks; actions?: string[] };
}

export interface UiLayoutView {
    version: number;
    layout: UiLayout | null;
}

export interface UiLayoutSave {
    baseVersion: number;
    layout: UiLayout | null;
}

export interface HudBlockSpec {
    /** The first one is the editor's default */
    zones: readonly HudZone[];
    /** cells */
    min: HudSize;
    max: HudSize;
    default: HudPlace;
    /** smallest usable pixels; `col` applies when the block is taller than wide */
    px: { row: HudSize; col?: HudSize };
    audience: 'all' | 'dm' | 'player';
    required?: true;
    defaultOff?: true;
    warnOff?: true;
}

export type HudViewer = 'dm' | 'player';
