import { useMemo } from 'react';

import type { MapStageEditing } from '../map-stage-types';

import { knownMap } from '@/lib/utils/battle/fog/known-map';
import { withoutUnseenHazards } from '@/lib/utils/battle/fog/unseen-hazards';
import { cellKey, isMoveMark } from '@/lib/utils/battle/grid';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import type { BattleMapConfig, BattleMapView } from '@/types/battle/grid';

type Seeing = Pick<MapStageEditing, 'fog' | 'dmView'>;

const fogOver = ({ fog, dmView }: Seeing) =>
    fog && !dmView && fog.mode !== 'off' ? fog : undefined;

/** The cells out of the fog; undefined when nothing hides them from this viewer. */
export const seenCellsOf = (
    editing: Seeing
): ReadonlySet<string> | undefined => fogOver(editing)?.visible;

/** A fog sheet hides part of the map from this viewer: nothing may draw its picture past the sheet. */
export const coversMap = (
    map: BattleMapConfig,
    fog: MapStageEditing['fog'],
    modeCells: ReadonlySet<string> | null | undefined
): boolean =>
    (!!fog && !fog.dmEditing && fog.mode !== 'off') ||
    (hasMapMode(map) && !!modeCells);

/** The map without what this viewer has not seen: the clouds are not opaque */
export function useSeenMap(
    map: BattleMapConfig,
    editing: Seeing
): BattleMapConfig {
    const { visible, explored, mode } = fogOver(editing) ?? {};

    return useMemo(
        () =>
            visible && explored
                ? knownMap(withoutUnseenHazards(map, visible), {
                      cells: explored,
                      rim: mode === 'reveal',
                  })
                : map,
        [map, visible, explored, mode]
    );
}

/**
 * The cells the steps are drawn in; undefined = all. A fog of sight lies over the true walls, the
 * browser counts it from them, so the outline of the steps would show their shape.
 */
export const stepCellsOf = (
    editing: Seeing
): ReadonlySet<string> | undefined => {
    const fog = fogOver(editing);

    return fog?.mode === 'vision' ? fog.explored : undefined;
};

export function useSeenMarks(
    marks: BattleMapView['marks'],
    editing: Seeing
): BattleMapView['marks'] {
    const cells = stepCellsOf(editing);

    return useMemo(
        () =>
            marks && cells
                ? new Map(
                      [...marks].filter(
                          ([key, mark]) => !isMoveMark(mark) || cells.has(key)
                      )
                  )
                : marks,
        [marks, cells]
    );
}

/** What the minimap blackens: it has no clouds of its own */
export function useHiddenCells(
    { cols, rows }: Pick<BattleMapConfig, 'cols' | 'rows'>,
    editing: Seeing
): string[] | null {
    const explored = fogOver(editing)?.explored;

    return useMemo(
        () =>
            explored
                ? Array.from({ length: cols * rows }, (_, i) =>
                      cellKey({ x: i % cols, y: Math.floor(i / cols) })
                  ).filter((key) => !explored.has(key))
                : null,
        [cols, rows, explored]
    );
}
