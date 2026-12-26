import { type RefObject, useMemo } from 'react';

import type { GridCellActions, GridScene } from '../grid/GridLayer';
import type { MapStageEditing, MapStageLayout } from '../map-stage-types';
import type { PlacedToken } from '../tokens/useMapStageTokens';
import { stepCellsOf } from './useSeenMap';

import { cellKey, cellsOf } from '@/lib/utils/battle/grid';
import type { LightEmitter } from '@/lib/utils/battle/vision/light';
import type {
    BattleMapActions,
    BattleMapView,
    GridKind,
} from '@/types/battle-grid';

interface SceneParams {
    view?: BattleMapView;
    layout: MapStageLayout;
    editing: MapStageEditing;
    emitters: LightEmitter[];
}

export function useGridScene({
    view,
    layout,
    editing,
    emitters,
}: SceneParams): GridScene {
    const { rotated, window: gridWindow } = layout;

    const { clickableBlocked, showBlocked } = editing;

    const round = view?.round;

    const reachSearch = view?.reach?.search;

    const stepCells = stepCellsOf(editing);

    const through = useMemo(
        () =>
            reachSearch
                ? [...reachSearch.parent.keys()].filter(
                      (k) =>
                          !reachSearch.cost.has(k) &&
                          (!stepCells || stepCells.has(k))
                  )
                : undefined,
        [reachSearch, stepCells]
    );

    const cellFeet = view?.cellFeet;

    const light = useMemo(
        () => (cellFeet ? { emitters, cellFeet } : undefined),
        [emitters, cellFeet]
    );

    return useMemo(
        () => ({
            round,
            rotated,
            clickableBlocked,
            showBlocked,
            window: gridWindow,
            through,
            light,
        }),
        [
            round,
            rotated,
            clickableBlocked,
            showBlocked,
            gridWindow,
            through,
            light,
        ]
    );
}

interface CellParams {
    actions?: BattleMapActions;
    fogActive?: boolean;
    grid: GridKind;
    tokens: { placed: PlacedToken[]; movingId: string | null };
    wasDragged: () => boolean;
    svgRef: RefObject<SVGSVGElement | null>;
}

export function useCellActions({
    actions,
    fogActive,
    grid,
    tokens: { placed, movingId },
    wasDragged,
    svgRef,
}: CellParams): GridCellActions {
    const onCellClick = actions?.onCellClick;

    const onCellHover = actions?.onCellHover;

    const dragCells = useMemo(() => {
        const mover = movingId
            ? placed.find((x) => x.p.basicInfo.id === movingId)
            : undefined;

        return mover ? new Set(cellsOf(mover.p, grid).map(cellKey)) : undefined;
    }, [movingId, placed, grid]);

    return useMemo<GridCellActions>(
        () => ({
            onCellClick,
            onCellHover: fogActive ? undefined : onCellHover,
            wasDragged,
            svgRef,
            tokenDrag: fogActive ? undefined : dragCells,
        }),
        [fogActive, onCellClick, onCellHover, wasDragged, svgRef, dragCells]
    );
}
