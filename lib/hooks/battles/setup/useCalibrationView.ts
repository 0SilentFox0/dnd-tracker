'use client';

import { type PointerEvent, useState } from 'react';

import type { BattleMapEditor } from './useBattleMapEditor';
import type { GridCalibrationController } from './useGridCalibration';

import { backgroundColsOf, backgroundRowsOf } from '@/lib/utils/battle/grid';

interface Size {
    width: number;
    height: number;
}

interface Box {
    left: number;
    top: number;
    width: number;
    height: number;
}

export const pointerToImage = (
    client: { x: number; y: number },
    box: Box,
    image: Size
) => ({
    x: ((client.x - box.left) / box.width) * image.width,
    y: ((client.y - box.top) / box.height) * image.height,
});

export function useCalibrationView(
    editor: BattleMapEditor,
    calibration: GridCalibrationController
) {
    const { map } = editor.state;

    const { state, actions } = calibration;

    const { image, preview } = state;

    const [zoom, setZoom] = useState(1);

    const grid = image
        ? (preview ?? {
              backgroundCols: backgroundColsOf(map, image),
              backgroundRows: backgroundRowsOf(map, image),
              gridOffset: map.gridOffset ?? { x: 0, y: 0 },
          })
        : null;

    const toImagePoint = (e: PointerEvent<HTMLDivElement>) =>
        pointerToImage(
            { x: e.clientX, y: e.clientY },
            e.currentTarget.getBoundingClientRect(),
            { width: image?.width ?? 0, height: image?.height ?? 0 }
        );

    const onDown = (e: PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        actions.press(toImagePoint(e));
    };

    const onMove = (e: PointerEvent<HTMLDivElement>) => {
        if (e.buttons) actions.drag(toImagePoint(e));
    };

    return { zoom, setZoom, grid, onDown, onMove };
}
