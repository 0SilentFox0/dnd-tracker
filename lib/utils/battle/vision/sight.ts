import { illusoryCellsFor } from './illusion';
import { lightAt, type LightSource } from './light';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { withSelf } from '@/lib/utils/abilities/engine/core/participants';
import {
    cellKey,
    footprintDistance,
    gridOf,
} from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface SightEnv {
    map: BattleMapConfig | null | undefined;
    participants: BattleParticipant[];
    cellFeet: number;
    emitters?: LightSource[];
}

/** Made by `sightEnvOf`: whoever asks about darkness brings every source of light */
export type LitSightEnv = SightEnv & { emitters: LightSource[] };

type Sense = 'blindsight' | 'truesight' | 'darkvision' | 'seeInvisible';

/** Longest range in feet of any of `senses` the viewer has. */
export function senseRangeOf(
    env: SightEnv,
    viewer: BattleParticipant,
    senses: readonly Sense[]
): number {
    return collectModifiers(
        withSelf(env.participants, viewer),
        viewer.basicInfo.id,
        {
            flag: 'sense',
        }
    ).flags.reduce(
        (best, f) =>
            f.flag === 'sense' &&
            (senses as readonly string[]).includes(f.sense)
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
        env.cellFeet;

    return senseRangeOf(env, viewer, senses) >= feet;
}

export const hasLightData = (map: SightEnv['map']) =>
    !!map?.ambientLight || hasZoneLight(map);

/** Darkness over the whole footprint of `p`. It is magical only when every cell is: a creature partly under a Darkness spell is still open to darkvision. */
export function darknessOver(
    env: LitSightEnv,
    p: BattleParticipant
): 'ordinary' | 'magical' | null {
    if (!hasLightData(env.map) || p.battleData.litUnseen) return null;

    const readings = cellsOf(p, gridOf(env.map)).map((c) =>
        lightAt(env.map, env.emitters, cellKey(c), env.cellFeet)
    );

    if (!readings.every((r) => r.level === 'darkness')) return null;

    return readings.every((r) => r.magical) ? 'magical' : 'ordinary';
}

/**
 * Whether `viewer` cannot see `seen`. Obscured terrain and magical darkness block by the cells of `at`
 * (default `seen`); ordinary darkness blocks by the cells of `seen`.
 */
export function sightBlocked(
    env: LitSightEnv,
    viewer: BattleParticipant,
    seen: BattleParticipant | undefined,
    at: BattleParticipant | undefined = seen
): boolean {
    const terrain = env.map?.terrain;

    if (!at || !isOnMap(at)) return false;

    const grid = gridOf(env.map);

    const atCells = cellsOf(at, grid);

    const hollow = illusoryCellsFor(env.map, viewer, env.participants, {
        cellFeet: env.cellFeet,
    });

    const obscured =
        !!terrain &&
        atCells.some((c) => {
            const key = cellKey(c);

            return terrain[key]?.obscured && !hollow.has(key);
        });

    if (obscured)
        return !hasSenseOf(env, viewer, seen, ['blindsight', 'truesight']);

    // Magical darkness also blinds those standing in it.
    if (darknessOver(env, at) === 'magical')
        return !hasSenseOf(env, viewer, seen, ['blindsight', 'truesight']);

    const darkness = darknessOver(env, seen && isOnMap(seen) ? seen : at);

    return (
        !!darkness &&
        !hasSenseOf(
            env,
            viewer,
            seen,
            darkness === 'magical'
                ? ['blindsight', 'truesight']
                : ['blindsight', 'truesight', 'darkvision']
        )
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
    hasSenseOf(env, viewer, other, ['blindsight', 'truesight', 'seeInvisible']);

/** `viewer` unlocks the reveals bound to their own spell (`to: 'grantSource'`). */
export function isRevealed(
    participants: BattleParticipant[],
    p: BattleParticipant | undefined,
    viewer?: BattleParticipant
): boolean {
    if (!p) return false;

    const { flags } = collectModifiers(
        withSelf(participants, p),
        p.basicInfo.id,
        {
            flag: 'revealed',
        }
    );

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
