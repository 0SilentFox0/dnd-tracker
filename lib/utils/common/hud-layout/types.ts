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

/** px; one number or each side */
export type HudMargin =
    | number
    | [top: number, right: number, bottom: number, left: number];

/** An absent field is the block's own look; the default values are never stored */
export interface HudStyle {
    frame?: 'ornate' | 'thin' | 'none';
    /** % opacity of the background */
    bg?: number;
    /** % of the whole content */
    scale?: 85 | 100 | 115 | 130;
    font?: 'book' | 'sans' | 'narrow';
    /** % of the text alone */
    text?: 90 | 100 | 110 | 120;
}

export interface HudPlace extends HudSize {
    z: HudZone;
    /** shrinks the block inside its cells */
    m?: HudMargin;
    p?: number;
    s?: HudStyle;
    lock?: true;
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
    /** frame and background cannot be set: the block paints its own */
    style?: 'scale';
    /** no frame of its own: the slot draws a backing for one */
    bare?: true;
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
