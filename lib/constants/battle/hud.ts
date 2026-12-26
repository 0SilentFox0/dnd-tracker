import type {
    HudBlockId,
    HudBlocks,
    HudBlockSpec,
    HudPlace,
    HudSize,
    HudZone,
} from '@/types/battle/interface';

export const HUD_COLS = 32;
export const HUD_ROWS = 18;

/** Anchor in cells; `ax`/`ay` is the share of the block lying before the anchor. */
export const HUD_ZONES: Record<
    HudZone,
    { x: number; y: number; ax: 0 | 0.5 | 1; ay: 0 | 0.5 | 1 }
> = {
    tl: { x: 0, y: 0, ax: 0, ay: 0 },
    tl2: { x: 8, y: 0, ax: 0, ay: 0 },
    tc: { x: 16, y: 0, ax: 0.5, ay: 0 },
    tr2: { x: 26, y: 0, ax: 1, ay: 0 },
    tr: { x: 32, y: 0, ax: 1, ay: 0 },
    t2: { x: 16, y: 2, ax: 0.5, ay: 0 },
    l1: { x: 0, y: 2, ax: 0, ay: 0 },
    l2: { x: 0, y: 9, ax: 0, ay: 0.5 },
    l3: { x: 0, y: 14, ax: 0, ay: 1 },
    li: { x: 3, y: 9, ax: 0, ay: 0.5 },
    r1: { x: 32, y: 2, ax: 1, ay: 0 },
    r2: { x: 32, y: 9, ax: 1, ay: 0.5 },
    r3: { x: 32, y: 14, ax: 1, ay: 1 },
    ri: { x: 25, y: 9, ax: 1, ay: 0.5 },
    b2: { x: 16, y: 14, ax: 0.5, ay: 1 },
    bl: { x: 0, y: 18, ax: 0, ay: 1 },
    bl2: { x: 9, y: 18, ax: 0, ay: 1 },
    bc: { x: 16, y: 18, ax: 0.5, ay: 1 },
    br2: { x: 23, y: 18, ax: 1, ay: 1 },
    br: { x: 32, y: 18, ax: 1, ay: 1 },
};

const size = (w: number, h: number): HudSize => ({ w, h });

const at = (z: HudZone, w: number, h: number): HudPlace => ({ z, w, h });

export const HUD_BLOCKS: Record<HudBlockId, HudBlockSpec> = {
    hero: {
        zones: ['bl', 'bl2', 'bc', 'l3'],
        min: size(2, 2),
        max: size(16, 6),
        default: at('bl', 13, 4),
        px: { row: size(90, 90) },
        audience: 'all',
        warnOff: true,
    },
    dock: {
        zones: ['br', 'br2', 'bc', 'bl2', 'bl'],
        min: size(5, 2),
        max: size(14, 5),
        default: at('br', 11, 3),
        px: { row: size(306, 96) },
        audience: 'all',
        required: true,
    },
    initiative: {
        zones: ['tc', 'tl2', 'tr2', 't2', 'l2', 'r2'],
        min: size(2, 2),
        max: size(20, 12),
        default: at('tc', 10, 2),
        px: { row: size(200, 78), col: size(64, 200) },
        audience: 'all',
        warnOff: true,
    },
    tools: {
        zones: ['tr2', 'tl2', 'r1', 'r2', 'r3', 'l1', 'l2', 'l3', 'b2'],
        min: size(1, 1),
        max: size(6, 5),
        default: at('tr2', 3, 1),
        px: { row: size(170, 42), col: size(44, 150) },
        audience: 'all',
    },
    palette: {
        zones: ['l1', 'l2', 'l3', 'li', 'r1', 'r2', 'r3', 'ri', 'b2'],
        min: size(1, 1),
        max: size(10, 12),
        default: at('l1', 2, 9),
        px: { row: size(330, 56), col: size(52, 330) },
        audience: 'dm',
        warnOff: true,
    },
    dm: {
        zones: ['r1', 'r2', 'r3', 'ri', 'l1', 'l2', 'l3', 'li'],
        min: size(4, 5),
        max: size(12, 14),
        default: at('r1', 7, 12),
        px: { row: size(320, 256) },
        audience: 'dm',
    },
    call: {
        zones: ['l3', 'l1', 'r1', 'r3', 'li', 'ri', 'bl', 'br', 'bl2'],
        min: size(1, 1),
        max: size(11, 9),
        default: at('l3', 2, 2),
        px: { row: size(56, 56) },
        audience: 'all',
    },
    topbar: {
        zones: ['tl', 'tl2', 'tc', 'tr2', 'tr'],
        min: size(4, 1),
        max: size(9, 2),
        default: at('tl', 7, 2),
        px: { row: size(240, 50) },
        audience: 'all',
        required: true,
    },
    menu: {
        zones: ['tr', 'tr2', 'tl2', 'tl'],
        min: size(3, 1),
        max: size(8, 2),
        default: at('tr', 4, 1),
        px: { row: size(224, 40) },
        audience: 'all',
        required: true,
    },
    timer: {
        zones: ['t2', 'tc', 'tl2', 'tr2', 'b2', 'bc'],
        min: size(2, 1),
        max: size(10, 2),
        default: at('t2', 5, 1),
        px: { row: size(120, 28) },
        audience: 'all',
        defaultOff: true,
    },
    party: {
        zones: ['li', 'ri', 'l1', 'l2', 'l3', 'r1', 'r2', 'r3'],
        min: size(4, 3),
        max: size(9, 12),
        default: at('li', 5, 8),
        px: { row: size(200, 120) },
        audience: 'all',
        defaultOff: true,
    },
    log: {
        zones: [
            'ri',
            'li',
            'r1',
            'r2',
            'r3',
            'l1',
            'l2',
            'l3',
            'b2',
            'bl2',
            'bc',
            'br2',
        ],
        min: size(5, 3),
        max: size(13, 12),
        default: at('ri', 6, 8),
        px: { row: size(260, 140) },
        audience: 'all',
        defaultOff: true,
    },
    audio: {
        zones: ['r3', 'l3', 'r1', 'l1', 'ri', 'li', 'tl2', 'tr2'],
        min: size(2, 1),
        max: size(7, 7),
        default: at('r3', 4, 5),
        px: { row: size(150, 40) },
        audience: 'player',
    },
};

/** Who gets room first; the tail folds first */
export const HUD_PRIORITY: readonly HudBlockId[] = [
    'dock',
    'topbar',
    'menu',
    'hero',
    'initiative',
    'dm',
    'palette',
    'call',
    'timer',
    'tools',
    'party',
    'log',
    'audio',
];

/** The editor's starting point; «standard» itself stores nothing */
export const HUD_DEFAULT_BLOCKS: HudBlocks = Object.fromEntries(
    Object.entries(HUD_BLOCKS).map(([id, spec]) => [
        id,
        spec.defaultOff ? null : spec.default,
    ])
);

export const HUD_PRESETS: Record<'moreMap' | 'video', HudBlocks> = {
    moreMap: {
        ...HUD_DEFAULT_BLOCKS,
        topbar: at('tl', 5, 2),
        initiative: at('tc', 7, 2),
        hero: at('bl', 3, 3),
        dock: at('br', 8, 3),
        dm: at('r1', 6, 7),
        palette: at('l1', 1, 7),
        audio: at('r3', 3, 1),
    },
    video: {
        ...HUD_DEFAULT_BLOCKS,
        call: at('r1', 9, 6),
        dm: at('r3', 7, 6),
        party: at('li', 5, 8),
        hero: at('bl', 9, 4),
    },
};

export const ORDERABLE_ACTIONS: readonly string[] = [
    'attack',
    'magic',
    'channel',
    'ability',
    'core',
    'bonus',
    'gear',
    'strikeAndReturn',
];
