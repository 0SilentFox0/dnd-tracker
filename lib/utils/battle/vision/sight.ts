import { lightEmitters } from './emitters';
import { lightAt } from './light';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import { cellKey, footprintDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface SightEnv {
    map: BattleMapConfig | null | undefined;
    participants: BattleParticipant[];
    cellFeet?: number;
}

type Sense = 'blindsight' | 'truesight' | 'darkvision' | 'seeInvisible';

export function hasSenseOf(
    env: SightEnv,
    viewer: BattleParticipant,
    other: BattleParticipant | undefined,
    senses: readonly Sense[]
): boolean {
    if (!other || !isOnMap(viewer) || !isOnMap(other)) return false;

    const grid = gridOf(env.map);

    const feet =
        footprintDistance(cellsOf(viewer, grid), cellsOf(other, grid), grid) *
        (env.cellFeet ?? 5);

    return collectModifiers(withSelf(env.participants, viewer), viewer.basicInfo.id, {
        flag: 'sense',
    }).flags.some(
        (f) =>
            f.flag === 'sense' &&
            (senses as readonly string[]).includes(f.sense) &&
            f.range >= feet
    );
}

/** Whether `viewer` cannot see `seen` because the cells of `at` (default `seen`) are obscured or dark. */
export function sightBlocked(
    env: SightEnv,
    viewer: BattleParticipant,
    seen: BattleParticipant | undefined,
    at: BattleParticipant | undefined = seen
): boolean {
    const terrain = env.map?.terrain;

    if (!at || !isOnMap(at)) return false;

    const grid = gridOf(env.map);

    const cells = cellsOf(at, grid);

    const obscured =
        !!terrain && cells.some((c) => terrain[cellKey(c)]?.obscured);

    if (obscured)
        return !hasSenseOf(env, viewer, seen, ['blindsight', 'truesight']);

    if (!env.map?.ambientLight && !hasZoneLight(env.map)) return false;

    const emitters = lightEmitters(env.participants, env.map);

    const readings = cells.map((c) =>
        lightAt(env.map, emitters, cellKey(c), env.cellFeet)
    );

    if (!readings.every((r) => r.level === 'darkness')) return false;

    const magical = readings.some((r) => r.magical);

    return !hasSenseOf(
        env,
        viewer,
        seen,
        magical
            ? ['blindsight', 'truesight']
            : ['blindsight', 'truesight', 'darkvision']
    );
}

const hasZoneLight = (map: SightEnv['map']) =>
    !!map?.terrain && Object.values(map.terrain).some((t) => t?.light);

/** Truesight, blindsight or See Invisible cancels the benefits of `invisible`. */
export const seesInvisible = (
    env: SightEnv,
    viewer: BattleParticipant,
    other: BattleParticipant | undefined
) =>
    hasSenseOf(env, viewer, other, [
        'blindsight',
        'truesight',
        'seeInvisible',
    ]);

export const isRevealed = (
    participants: BattleParticipant[],
    p: BattleParticipant | undefined
) =>
    !!p &&
    collectModifiers(withSelf(participants, p), p.basicInfo.id, {
        flag: 'revealed',
    }).flags.length > 0;
