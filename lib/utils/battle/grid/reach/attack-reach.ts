import * as check from './reach-check';

import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { isAttackable } from '@/lib/utils/abilities/engine/core/participants';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { footprintDistance, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export { attackRangeCells, rangeBands } from './reach-check';

const reachOf = (rules: Ruleset) => ruleSystemOf(rules).combat.reach;

export const meleeReachCells = (
    p: BattleParticipant,
    attack: BattleAttack,
    rules: Ruleset
): number => check.meleeReachCells(p, attack, reachOf(rules));

export const isThrownAtRange = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    target: BattleParticipant,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): boolean =>
    check.isThrownAtRange(attacker, attack, target, {
        map,
        rules,
        reach: reachOf(rules),
    });

/** A weapon thrown at a distant target counts as ranged */
export const shownAttackKind = (
    attacker: BattleParticipant | undefined,
    attack: BattleAttack | undefined,
    target: BattleParticipant | undefined,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): 'ranged' | 'melee' | null => {
    if (!attack) return null;

    return attackKindOf(attack.type) === AttackType.RANGED ||
        (attacker &&
            target &&
            isThrownAtRange(attacker, attack, target, map, rules))
        ? 'ranged'
        : 'melee';
};

export const rangeDisadvantageReasons = (
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attack: BattleAttack,
    target: BattleParticipant,
    rules: Ruleset
): LogLine[] =>
    check.rangeDisadvantageReasons(
        map,
        participants,
        attacker,
        attack,
        target,
        rules,
        reachOf(rules)
    );

export const attackReachError = (
    map: BattleMapConfig | null,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attack: BattleAttack,
    targets: BattleParticipant[],
    rules: Ruleset
): LogLine | null =>
    check.attackReachError(
        map,
        participants,
        attacker,
        attack,
        targets,
        rules,
        reachOf(rules)
    );

export function segmentReachError(
    map: BattleMapConfig | null,
    attacker: BattleParticipant,
    attack: BattleAttack,
    segmentCells: string[],
    rules: Ruleset
): LogLine | null {
    if (!map || !attacker.battleData.position) return null;

    const grid = gridOf(map);

    const cells = segmentCells.map((k) => {
        const [x, y] = k.split(':').map(Number);

        return { x, y };
    });

    const distance = footprintDistance(cellsOf(attacker, grid), cells, grid);

    const limit =
        attackKindOf(attack.type) === AttackType.MELEE
            ? meleeReachCells(attacker, attack, rules)
            : check.attackRangeCells(attack.range, rules);

    return limit !== null && distance > limit
        ? textRef(REJECT.targetOutOfAttackRange)
        : null;
}

export function enemiesInReach(
    map: BattleMapConfig | null,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attack: BattleAttack,
    rules: Ruleset
): BattleParticipant[] {
    return participants.filter(
        (p) =>
            isHostile(map, attacker, p) &&
            isAttackable(p) &&
            isOnMap(p) &&
            attackReachError(
                map,
                participants,
                attacker,
                attack,
                [p],
                rules
            ) === null
    );
}

export function pickAttack(
    map: BattleMapConfig | null,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attacks: BattleAttack[],
    target: BattleParticipant,
    rules: Ruleset
): { attack: BattleAttack | null; error: LogLine | null } {
    const isMelee = (a: BattleAttack) =>
        attackKindOf(a.type) === AttackType.MELEE;

    const usable = attacks.filter((a) => a.hand !== 'off');

    let meleeError: LogLine | null = null;

    let rangedError: LogLine | null = null;

    for (const attack of [
        ...usable.filter(isMelee),
        ...usable.filter((a) => !isMelee(a)),
    ]) {
        const e = attackReachError(
            map,
            participants,
            attacker,
            attack,
            [target],
            rules
        );

        if (e === null) return { attack, error: null };

        if (isMelee(attack)) meleeError ??= e;
        else rangedError ??= e;
    }

    const grid = gridOf(map);

    const adjacent =
        !!target.battleData.position &&
        footprintDistance(
            cellsOf(attacker, grid),
            cellsOf(target, grid),
            grid
        ) <= 1;

    return {
        attack: null,
        error: adjacent
            ? (meleeError ?? rangedError)
            : (rangedError ?? meleeError),
    };
}
