import { lightAt } from './light';
import { senseRangeOf,type SightEnv } from './sight';

import { HERO_TORCH_CELLS, ParticipantSourceType } from '@/lib/constants/battle';
import { cellDistance, cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

export interface CanSeeScene extends SightEnv {
    /** Mode geometry: line of sight and field of view to the cell, walls included. */
    inView?(cell: GridPoint): boolean;
    /** Light the map itself places (static lamps, emissive tiles), already blocked by walls. */
    staticLit?(cell: GridPoint): boolean;
}

const SEES_IN_DARK = ['blindsight', 'truesight', 'darkvision'] as const;

const SEES_IN_MAGICAL_DARK = ['blindsight', 'truesight'] as const;

/**
 * Whether `viewer` sees `cell`: in view, and lit or within darkvision range.
 * Adjacent cells are always felt. A map with no light data stays fully lit, so only maps that opt in change anything.
 */
export function canSee(
    viewer: BattleParticipant,
    cell: GridPoint,
    scene: CanSeeScene
): boolean {
    const from = viewer.battleData.position;

    if (!from) return false;

    const reach = cellDistance(from, cell, gridOf(scene.map));

    if (reach === 0) return true;

    if (scene.inView && !scene.inView(cell)) return false;

    if (reach <= 1) return true;

    const { map } = scene;

    if (!map?.ambientLight && !scene.staticLit) return true;

    const key = cellKey(cell);

    if (lightAt(map, scene.emitters ?? [], key, scene.cellFeet).level !== 'darkness')
        return true;

    const magical = map?.terrain?.[key]?.light === 'darkness';

    if (!magical && scene.staticLit?.(cell)) return true;

    if (
        !magical &&
        reach <= HERO_TORCH_CELLS &&
        viewer.basicInfo.sourceType === ParticipantSourceType.CHARACTER
    )
        return true;

    const feet = reach * (scene.cellFeet ?? 5);

    return (
        senseRangeOf(scene, viewer, magical ? SEES_IN_MAGICAL_DARK : SEES_IN_DARK) >=
        feet
    );
}
