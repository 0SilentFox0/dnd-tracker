'use client';

import { useCallback } from 'react';

import type { LookEditing } from '../look';
import type { EdgeEditing } from './useEdgeStroke';
import { useStrokePaint } from './useStrokePaint';

import type { FogBrush } from '@/lib/hooks/battle/map-tools/fog/useMapFogTool';
import type {
    BattleMapActions,
    GridKind,
    GridPoint,
} from '@/types/battle/grid';

interface Params {
    dims: { cols: number; rows: number };
    grid: GridKind;
    tools: {
        strokeTool?: boolean;
        edges?: EdgeEditing | null;
        look?: LookEditing | null;
        fog?: {
            active: boolean;
            brush: FogBrush;
            onStroke(cells: GridPoint[]): void;
        };
    };
    actions?: BattleMapActions;
}

/** One cell stroke for whichever brush is on: look, fog or terrain. `drawing` is any tool that takes the drag from the camera. */
export function useMapPainting({ dims, grid, tools, actions }: Params) {
    const { fog } = tools;

    const terrainPainting = Boolean(tools.strokeTool && actions?.onStroke);

    const fogPainting = Boolean(
        fog?.active && (fog.brush === 'brush' || fog.brush === 'erase')
    );

    const lookStroke = tools.look?.stroke ?? null;

    const painting = terrainPainting || fogPainting || !!lookStroke;

    const drawing = painting || !!tools.edges || !!fog?.active;

    const onPaintStroke = useCallback(
        (cells: GridPoint[]) => {
            if (lookStroke) lookStroke(cells);
            else if (fogPainting) fog?.onStroke(cells);
            else actions?.onStroke?.(cells);
        },
        [lookStroke, fogPainting, fog, actions]
    );

    const { svgRef, preview, onStrokeStart } = useStrokePaint({
        painting,
        dims,
        grid,
        onStroke: onPaintStroke,
    });

    return { painting, drawing, svgRef, preview, onStrokeStart };
}
