import { AttackType } from '@/lib/constants/battle';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import {
    apexOf,
    templateAimAllowed,
    templateArea,
} from '@/lib/utils/battle/grid/areas/template';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { type CellMark } from '@/lib/utils/battle/grid/map/view';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { pickAttack } from '@/lib/utils/battle/grid/reach/attack-reach';
import { shotObstacle } from '@/lib/utils/battle/grid/reach/line-of-fire';
import { wallsAllowAim } from '@/lib/utils/battle/grid/reach/sight';
import type { MapAim } from '@/lib/utils/battle/interaction/types';
import { isHostile, modeAimHiddenText } from '@/lib/utils/battle/modes/engine';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapView,
    GridPoint,
} from '@/types/battle/grid';

export function enemyAt(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    of: BattleParticipant | null,
    key: string
): BattleParticipant | undefined {
    return participants.find(
        (x) =>
            !!of &&
            isHostile(map, of, x) &&
            isOnMap(x) &&
            cellsOf(x, gridOf(map)).some((c) => cellKey(c) === key)
    );
}

export interface TrajectoryInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    marks: BattleMapView['marks'];
    current: BattleParticipant | null;
    rules: Ruleset;
}

export function deriveTrajectory(
    { map, participants, marks, current, rules }: TrajectoryInput,
    hover: GridPoint | null
): BattleMapView['trajectory'] {
    if (!current || !hover || marks?.get(cellKey(hover)) !== 'target')
        return null;

    const target = enemyAt(map, participants, current, cellKey(hover));

    const attack =
        target &&
        pickAttack(
            map,
            participants,
            current,
            current.battleData.attacks ?? [],
            target,
            rules
        ).attack;

    if (!target || !attack) return null;

    const kind =
        attackKindOf(attack.type) === AttackType.MELEE ? 'melee' : 'ranged';

    const obstacle =
        kind === 'ranged'
            ? shotObstacle(map, participants, current, target)
            : null;

    return {
        fromId: current.basicInfo.id,
        targetId: target.basicInfo.id,
        to: hover,
        kind,
        ...(obstacle && { cover: obstacle }),
    };
}

export interface AimScene {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    rules: Ruleset;
}

export function aimView(
    { map, participants, rules }: AimScene,
    aim: MapAim,
    at: GridPoint
): {
    marks: Map<string, CellMark>;
    aim: GridPoint | null;
    pulseFrom: GridPoint;
} | null {
    const caster = findParticipant(participants, aim.casterId);

    const grid = gridOf(map);

    if (
        !caster ||
        !isOnMap(caster) ||
        !templateAimAllowed(
            cellsOf(caster, grid),
            aim.template,
            at,
            aim.range,
            rules,
            grid
        ) ||
        modeAimHiddenText(map, caster, at) ||
        !wallsAllowAim(map, caster, at)
    )
        return null;

    const { cells } = templateArea(
        map,
        participants,
        caster,
        aim.template,
        at,
        rules
    );

    if (cells.length === 0) return null;

    const { shape, hollow } = aim.template;

    const pulseFrom =
        shape === 'cone' || shape === 'line'
            ? apexOf(cellsOf(caster, grid), at, grid)
            : at;

    return {
        marks: new Map(cells.map((key) => [key, 'template' as const])),
        aim: hollow ? null : at,
        pulseFrom,
    };
}
