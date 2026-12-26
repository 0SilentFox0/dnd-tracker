import { gridMetrics, UNIT } from '@/lib/utils/battle/grid/layout';
import type { BattleMapConfig, GridKind } from '@/types/battle/grid';

export function fitMapBox(
    avail: { width: number; height: number },
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    grid: GridKind = 'square'
): { width: number; height: number } {
    const span = gridMetrics(grid).size(map);

    const ratio = span.width / span.height;

    return {
        width: Math.min(avail.width, avail.height * ratio),
        height: Math.min(avail.height, avail.width / ratio),
    };
}

export interface MapView {
    width: number;
    height: number;
    rotated: boolean;
    grow: number;
}

export function viewCellPx(
    view: Pick<MapView, 'width' | 'rotated'>,
    win: { cols: number; rows: number }
): number {
    return view.width / (view.rotated ? win.rows : win.cols);
}

const ROTATE_MIN_RATIO = 1.15;

export const MIN_TAP_CELL_PX = 30;

export const MAX_FIT_CELL_PX = 96;

export const PHONE_FOCUS_CELL_PX = 44;

export function fitMapView(
    avail: { width: number; height: number },
    map: Pick<BattleMapConfig, 'cols' | 'rows'>,
    {
        rotatable = false,
        bothWays = false,
        fillWidth = false,
        taller = 1,
        minCell = 0,
        maxCell = 0,
        grid = 'square',
        cover,
        alwaysRotate = false,
    }: {
        rotatable?: boolean;
        bothWays?: boolean;
        fillWidth?: boolean;
        taller?: number;
        minCell?: number;
        maxCell?: number;
        grid?: GridKind;
        /** max cropped share of the box before falling back to contain; omit to disable */
        cover?: number;
        /** rotatable: a landscape map in a portrait box is always turned, whatever the gain */
        alwaysRotate?: boolean;
    } = {}
): MapView {
    const hex = grid === 'hex';

    const landscapeMapInPortrait =
        avail.height > avail.width &&
        (alwaysRotate
            ? map.cols > map.rows
            : map.cols >= map.rows * ROTATE_MIN_RATIO);

    const portraitMapInLandscape =
        bothWays &&
        avail.width > avail.height &&
        map.rows >= map.cols * ROTATE_MIN_RATIO;

    const rotated =
        !hex &&
        ((rotatable && landscapeMapInPortrait) || portraitMapInLandscape);

    const shown = rotated ? { cols: map.rows, rows: map.cols } : map;

    const span = gridMetrics(grid).size(shown);

    const ratio = span.width / span.height;

    const contain = () =>
        fillWidth
            ? {
                  width: avail.width,
                  height: hex
                      ? (avail.width * span.height) / span.width
                      : (avail.width * shown.rows) / shown.cols,
              }
            : fitMapBox(
                  { width: avail.width, height: avail.height * taller },
                  shown,
                  grid
              );

    const covered = {
        width: Math.max(avail.width, avail.height * ratio),
        height: Math.max(avail.height, avail.width / ratio),
    };

    const cropped =
        1 -
        Math.min(
            avail.width / (covered.width || 1),
            avail.height / (covered.height || 1)
        );

    const fitted =
        cover !== undefined && avail.width > 0 && cropped <= cover
            ? covered
            : contain();

    const capScale =
        maxCell > 0 && fitted.width > 0
            ? Math.min(
                  1,
                  (maxCell * (span.width / UNIT)) / fitted.width
              )
            : 1;

    const box = {
        width: fitted.width * capScale,
        height: fitted.height * capScale,
    };

    const grow =
        box.width > 0
            ? Math.max(1, (minCell * (span.width / UNIT)) / box.width)
            : 1;

    return {
        width: box.width * grow,
        height: box.height * grow,
        rotated,
        grow,
    };
}
