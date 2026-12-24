import { useMemo } from 'react';

import {
    cameraBounds,
    containZoom,
    focusCellPx,
    type Frame,
    lockedZoom,
    needsCamera,
} from '@/lib/utils/battle/camera';
import {
    fitMapView,
    mapSize,
    MAX_FIT_CELL_PX,
    MIN_TAP_CELL_PX,
    PHONE_FOCUS_CELL_PX,
    playableBounds,
    UNIT,
    viewCellPx,
} from '@/lib/utils/battle/grid';
import type { BattleMapConfig, GridKind } from '@/types/battle-grid';

const FIT_ZOOM_BOUNDS = { min: 1, max: 3 };

export const MAP_EDGE_PAD = 16;

const PHONE_EDGE_PAD = 0;

const PHONE_MAX_CROP = 0.5;

export function useBattleMapFrame(
    map: BattleMapConfig,
    avail: { width: number; height: number },
    phone: boolean,
    grid: GridKind,
    view: { isDM: boolean; lockCells: number | null } = {
        isDM: false,
        lockCells: null,
    }
) {
    const { lockCells } = view;

    const { cols, rows } = map;

    const edge = phone ? PHONE_EDGE_PAD : MAP_EDGE_PAD;

    const win = useMemo(
        () =>
            phone && grid !== 'hex'
                ? playableBounds(map)
                : { x: 0, y: 0, cols, rows },
        [phone, grid, map, cols, rows]
    );

    const inner = useMemo(
        () => ({
            width: Math.max(0, avail.width - 2 * edge),
            height: avail.height,
        }),
        [avail.width, avail.height, edge]
    );

    const fit = useMemo(
        () =>
            fitMapView(inner, win, {
                rotatable: phone,
                alwaysRotate: phone,
                bothWays: !phone,
                fillWidth: false,
                taller: 1,
                minCell: phone ? PHONE_FOCUS_CELL_PX : MIN_TAP_CELL_PX,
                maxCell: phone && grid !== 'hex' ? MAX_FIT_CELL_PX : 0,
                grid,
                cover: phone ? PHONE_MAX_CROP : Infinity,
            }),
        [inner, win, phone, grid]
    );

    const cameraMode = needsCamera(fit) || lockCells !== null;

    const fitAll = useMemo(
        () =>
            cameraMode
                ? fitMapView(inner, win, {
                      rotatable: phone,
                      alwaysRotate: phone,
                      bothWays: false,
                      fillWidth: false,
                      taller: 1,
                      maxCell: phone && grid !== 'hex' ? MAX_FIT_CELL_PX : 0,
                      grid,
                      cover: phone ? PHONE_MAX_CROP : Infinity,
                  })
                : fit,
        [cameraMode, inner, win, fit, phone, grid]
    );

    const renderedFit = cameraMode ? fitAll : fit;

    const scrollsX = phone && fit.width > inner.width + 0.5;

    const scrollsY = phone && fit.height > inner.height + 0.5;

    const side = Math.min(avail.width, avail.height);

    const stage = useMemo(
        () =>
            lockCells !== null ? { width: side, height: side } : avail,
        [lockCells, side, avail]
    );

    const box = useMemo(
        () =>
            cameraMode
                ? stage
                : { width: fit.width + 2 * edge, height: fit.height },
        [cameraMode, stage, fit.width, fit.height, edge]
    );

    const scrolls = scrollsX || scrollsY;

    /** Whatever is out of sight is reached by the camera, not by native scrolling. */
    const cameraPans = cameraMode || !scrolls;

    const span = mapSize(win, grid);

    const spanAcross = renderedFit.rotated ? span.height : span.width;

    const pxPerUnit = renderedFit.width / spanAcross;

    const gridCols = spanAcross / UNIT;

    const fitCell =
        grid === 'hex' ? fitAll.width / gridCols : viewCellPx(fitAll, win);

    const frame = useMemo<Frame | null>(() => {
        if (avail.width <= 0 || avail.height <= 0) return null;

        if (!cameraMode)
            return {
                avail: box,
                content: { width: fit.width, height: fit.height },
                bounds: view.isDM
                    ? {
                          ...FIT_ZOOM_BOUNDS,
                          min: Math.min(
                              1,
                              containZoom(
                                  avail,
                                  { width: fit.width, height: fit.height },
                                  edge
                              )
                          ),
                      }
                    : FIT_ZOOM_BOUNDS,
                inset: phone
                    ? undefined
                    : {
                          width: Math.max(0, (box.width - avail.width) / 2),
                          height: Math.max(0, (fit.height - avail.height) / 2),
                      },
                pad: edge,
            };

        const focusPx = focusCellPx(
            avail,
            phone ? PHONE_FOCUS_CELL_PX : MIN_TAP_CELL_PX
        );

        const content = { width: fitAll.width, height: fitAll.height };

        if (lockCells !== null) {
            const zoom = lockedZoom(stage, fitCell, lockCells);

            return {
                avail: stage,
                content,
                bounds: { min: zoom, max: zoom },
                focusZoom: zoom,
                pad: edge,
            };
        }

        return {
            avail,
            content,
            bounds: view.isDM
                ? {
                      ...cameraBounds(fitCell, focusPx),
                      min: Math.min(1, containZoom(avail, content, edge)),
                  }
                : cameraBounds(fitCell, focusPx),
            focusZoom: Math.max(1, focusPx / fitCell),
            pad: edge,
            snapPx: focusPx,
        };
    }, [
        cameraMode,
        phone,
        avail,
        box,
        fit.width,
        fit.height,
        fitAll.width,
        fitAll.height,
        fitCell,
        edge,
        lockCells,
        stage,
        view.isDM,
    ]);

    /** Sheet pixels per stage pixel: with the camera on, sheets are laid out at the working zoom, not at the whole map. */
    const detail = (cameraMode && frame?.focusZoom) || 1;

    return {
        detail,
        win,
        fit,
        fitAll,
        renderedFit,
        cameraMode,
        cameraPans,
        scrollsX,
        scrollsY,
        scrolls,
        pxPerUnit,
        frame,
        box,
    };
}

export type BattleMapFrame = ReturnType<typeof useBattleMapFrame>;
