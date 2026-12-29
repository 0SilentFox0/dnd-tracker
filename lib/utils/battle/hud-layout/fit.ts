import { clamp } from '@/lib/utils/common/clamp';
import type { HudSize } from '@/types/battle/interface';

export interface DockForm {
    compact: boolean;
    /** no cell labels */
    tight: boolean;
    /** `full` needs 148 px, `short` 114, `low` fits the smallest dock slot */
    height: 'full' | 'short' | 'low';
}

export function dockForm({ w, h }: HudSize): DockForm {
    return {
        compact: w < 440,
        tight: w < 660,
        height: h >= 148 ? 'full' : h >= 114 ? 'short' : 'low',
    };
}

const MEDAL_PX = 160;

/** The hit point plate hangs below the medallion */
const MEDAL_TAIL_PX = 8;

const TIMER_PX = 30;

const RIBBON_PX = 146;

/** Slot px in which the medallion is drawn `portrait` times its full size */
export const heroPortraitNeed = (portrait: number, timerUnder: boolean) => ({
    w: MEDAL_PX * portrait,
    h: MEDAL_PX * portrait + MEDAL_TAIL_PX + (timerUnder ? TIMER_PX : 0),
});

/** `portrait` = the block's factor: a bigger medallion stays within the slot */
export function heroForm(
    { w, h }: HudSize,
    timerUnder: boolean,
    portrait = 1
) {
    const room = h - MEDAL_TAIL_PX - (timerUnder ? TIMER_PX : 0);

    const byHeight = Math.floor((room / MEDAL_PX) * 100) / 100;

    const small = w < MEDAL_PX || byHeight < 0.75;

    const own = clamp(byHeight, 0.32, small ? 0.56 : 1);

    const zoom =
        portrait > 1
            ? clamp(Math.min(byHeight, w / MEDAL_PX), own, own * portrait)
            : own * portrait;

    /** width the ribbon loses to a bigger medallion */
    const taken = Math.max(0, MEDAL_PX * (zoom - own));

    return {
        small,
        /** of the medallion */
        zoom,
        ribbon: !small && w >= 500 + taken && h >= RIBBON_PX,
        slotRow: w >= 700 + taken,
    };
}
