import type { HudPlace, HudSize, HudZone } from './types';

export const HUD_COLS = 32;
export const HUD_ROWS = 18;

export const HUD_PADDING_PX = 12;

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

export const hudSize = (w: number, h: number): HudSize => ({ w, h });

export const hudPlace = (z: HudPlace['z'], w: number, h: number): HudPlace => ({
    z,
    w,
    h,
});
