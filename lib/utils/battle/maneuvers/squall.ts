import {
    attackShare,
    isEnemyOf,
    maneuverResult,
    pickedEnemies,
    primaryDamageType,
    strikeAll,
} from './strike';
import type { ManeuverInput, ManeuverResult } from './types';

import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    canStand,
    cellKey,
    feetToCells,
    footprint,
    participantsInCells,
    rayCells,
} from '@/lib/utils/battle/grid';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

function flightPath(
    map: BattleMapConfig,
    start: GridPoint,
    aim: GridPoint,
    rangeFeet: number | undefined,
    rules: Ruleset
): GridPoint[] {
    return rayCells(map, start, aim, {
        maxCells:
            rangeFeet === undefined
                ? Math.max(map.cols, map.rows)
                : feetToCells(rangeFeet, rules),
        stopAtTarget: true,
    });
}

export function squall(
    ps: BattleParticipant[],
    input: ManeuverInput
): ManeuverResult {
    const actor = findParticipant(ps, input.actorId);

    if (!actor) return maneuverResult(ps);

    const hit = {
        actorId: actor.basicInfo.id,
        damageType: primaryDamageType(actor),
        name: input.name,
        rules: input.rules,
        rng: input.rng,
        round: input.round,
        map: input.map,
    };

    const amount = attackShare(
        actor,
        ps,
        input.percentOfAttack,
        input.rng,
        input.rules
    );

    const start = actor.battleData.position;

    if (!input.map || !start || !input.targetCell) {
        const targets = pickedEnemies(
            ps,
            actor,
            input.targetIds,
            input.maxTargets ?? input.targetIds.length,
            input.map
        );

        return strikeAll(
            maneuverResult(ps),
            targets.map((t) => ({ targetId: t.basicInfo.id, amount })),
            hit
        );
    }

    const map = input.map;

    const grid = gridOf(map);

    const path = flightPath(
        map,
        start,
        input.targetCell,
        input.range,
        input.rules
    );

    const swept = new Set(
        path
            .flatMap((c) => footprint(c, footprintSizeOf(actor, grid), grid))
            .map(cellKey)
    );

    const victims = participantsInCells(ps, [...swept], start, grid).filter(
        isEnemyOf(actor, map)
    );

    const landing = [...path]
        .reverse()
        .find((c) => canStand(map, ps, actor, c));

    const moved = landing
        ? replaceParticipant(ps, {
              ...actor,
              battleData: { ...actor.battleData, position: landing },
          })
        : ps;

    return strikeAll(
        maneuverResult(moved),
        victims.map((t) => ({ targetId: t.basicInfo.id, amount })),
        hit
    );
}
