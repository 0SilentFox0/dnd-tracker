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

export interface HudSize {
    w: number;
    h: number;
}

export interface HudPlace extends HudSize {
    z: HudZone;
}

export type HudViewer = 'dm' | 'player';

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

/** null = switched off, absent = unknown to the stored save */
export type HudBlocksOf<Id extends string> = Partial<
    Record<Id, HudPlace | null>
>;

export interface HudRegistry<Id extends string> {
    blocks: Record<Id, HudBlockSpec>;
    /** every id, the important ones first: the tail folds first */
    priority: readonly Id[];
}
