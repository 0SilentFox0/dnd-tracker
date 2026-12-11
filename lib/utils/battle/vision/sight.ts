import { lightEmitters } from './emitters';
import { illusoryCellsFor } from './illusion';
import { lightAt, type LightEmitter } from './light';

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
    emitters?: LightEmitter[];
}

type Sense = 'blindsight' | 'truesight' | 'darkvision' | 'seeInvisible';

/** Longest range in feet of any of `senses` the viewer has. */
export function senseRangeOf(
    env: SightEnv,
    viewer: BattleParticipant,
    senses: readonly Sense[]
): number {
    return collectModifiers(withSelf(env.participants, viewer), viewer.basicInfo.id, {
        flag: 'sense',
    }).flags.reduce(
        (best, f) =>
            f.flag === 'sense' && (senses as readonly string[]).includes(f.sense)
                ? Math.max(best, f.range)
                : best,
        0
    );
}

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

    return senseRangeOf(env, viewer, senses) >= feet;
}

export const hasLightData = (map: SightEnv['map']) =>
    !!map?.ambientLight || hasZoneLight(map);

/** Env with light emitters resolved once; skipped on maps without light data. */
export function sightEnvOf(
    map: SightEnv['map'],
    participants: BattleParticipant[],
    cellFeet?: number
): SightEnv {
    return {
        map,
        participants,
        cellFeet,
        emitters: hasLightData(map) ? lightEmitters(participants, map) : [],
    };
}

/**
 * Whether `viewer` cannot see `seen`. Obscured terrain and magical darkness block by the cells of `at`
 * (default `seen`); ordinary darkness blocks by the cells of `seen`.
 */
export function sightBlocked(
    env: SightEnv,
    viewer: BattleParticipant,
    seen: BattleParticipant | undefined,
    at: BattleParticipant | undefined = seen
): boolean {
    const terrain = env.map?.terrain;

    if (!at || !isOnMap(at)) return false;

    const grid = gridOf(env.map);

    const atCells = cellsOf(at, grid);

    const hollow = illusoryCellsFor(env.map, viewer, env.participants);

    const obscured =
        !!terrain &&
        atCells.some((c) => {
            const key = cellKey(c);

            return terrain[key]?.obscured && !hollow.has(key);
        });

    if (obscured)
        return !hasSenseOf(env, viewer, seen, ['blindsight', 'truesight']);

    if (!hasLightData(env.map)) return false;

    const emitters = env.emitters ?? lightEmitters(env.participants, env.map);

    const readingsOf = (p: BattleParticipant) =>
        cellsOf(p, grid).map((c) =>
            lightAt(env.map, emitters, cellKey(c), env.cellFeet)
        );

    const dark = (rs: ReturnType<typeof readingsOf>) =>
        rs.every((r) => r.level === 'darkness');

    const own = readingsOf(at);

    // Magical darkness also blinds those standing in it; `every` so a footprint edge in ordinary dark does not count.
    if (dark(own) && own.every((r) => r.magical))
        return !hasSenseOf(env, viewer, seen, ['blindsight', 'truesight']);

    const target = seen && isOnMap(seen) ? seen : at;

    const seenReadings = readingsOf(target);

    if (!dark(seenReadings)) return false;

    // Footprint is magical only when every cell is; `some` would defeat darkvision on a partly Darkness-covered creature.
    const magical = seenReadings.every((r) => r.magical);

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

/** `viewer` unlocks the reveals bound to their own spell (`to: 'grantSource'`). */
export function isRevealed(
    participants: BattleParticipant[],
    p: BattleParticipant | undefined,
    viewer?: BattleParticipant
): boolean {
    if (!p) return false;

    const { flags } = collectModifiers(withSelf(participants, p), p.basicInfo.id, {
        flag: 'revealed',
    });

    if (flags.some((f) => f.flag === 'revealed' && !f.to)) return true;

    return (
        !!viewer &&
        flags.length > 0 &&
        p.battleData.activeEffects.some(
            (e) =>
                e.source?.participantId === viewer.basicInfo.id &&
                e.abilityEffects?.some(
                    (a) => a.kind === 'flag' && a.flag === 'revealed'
                )
        )
    );
}
