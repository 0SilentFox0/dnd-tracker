import {
    HUD_COLS,
    HUD_PADDING_PX,
    HUD_ROWS,
    HUD_ZONES,
    type HudSize,
    type HudZone,
} from '@/lib/utils/common/hud-layout';

export const cellOf = (screen: HudSize): HudSize => ({
    w: (screen.w - 2 * HUD_PADDING_PX) / HUD_COLS,
    h: (screen.h - 2 * HUD_PADDING_PX) / HUD_ROWS,
});

/** A zone anchor in screen pixels */
export function anchorOf(zone: HudZone, screen: HudSize) {
    const cell = cellOf(screen);

    const { x, y } = HUD_ZONES[zone];

    return {
        x: HUD_PADDING_PX + x * cell.w,
        y: HUD_PADDING_PX + y * cell.h,
    };
}

export function nearestZone(
    zones: readonly HudZone[],
    point: { x: number; y: number },
    screen: HudSize
): HudZone | undefined {
    const distance = (zone: HudZone) => {
        const at = anchorOf(zone, screen);

        return Math.hypot(at.x - point.x, at.y - point.y);
    };

    return [...zones].sort((a, b) => distance(a) - distance(b))[0];
}

/** Cells a side grows by when its handle on the `edge` side is dragged `delta` px; a centred block grows both ways */
export const grownBy = (
    delta: number,
    cell: number,
    anchor: 0 | 0.5 | 1,
    edge: -1 | 1
) => Math.round((delta / cell) * edge * (anchor === 0.5 ? 2 : 1));

export const cellsOfPx = (px: number, cell: number) =>
    Math.max(1, Math.round(px / cell));
