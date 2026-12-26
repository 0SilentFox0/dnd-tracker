import { isAdjacentOnMap } from './adjacency';
import { lineOfFire } from './line-of-fire';
import { wallsAllowSight } from './sight';

import { AttackType, EffectMarker } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { hasTrait } from '@/lib/utils/battle/common/weapon-trait';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    isOnMap,
    participantDistance,
} from '@/lib/utils/battle/grid/occupancy';
import {
    isHostile,
    modeEngages,
    modeMeleeBlockedText,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ReachRules } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

/** Reach checks that take the system's reach hook explicitly, for code a rule system itself imports */
export function attackRangeCells(
    range: string | undefined,
    rules: Ruleset
): number | null {
    return rangeBands(range, rules)?.long ?? null;
}

export function meleeReachCells(
    p: BattleParticipant,
    attack: BattleAttack,
    reachRules: ReachRules | undefined
): number {
    if (attack.reachCells) return attack.reachCells;

    return reachRules?.meleeCells(p, attack) ?? 1;
}

export function rangeBands(
    range: string | undefined,
    rules: Ruleset
): { normal: number; long: number } | null {
    const numbers = range?.match(/\d+/g);

    if (!numbers) return null;

    const cells = (n: string) =>
        Math.max(1, Math.floor(Number(n) / cellFeetOf(rules)));

    return {
        normal: cells(numbers[0]),
        long: cells(numbers[numbers.length - 1]),
    };
}

const isThrownMelee = (attack: BattleAttack, rules: Ruleset) =>
    attackKindOf(attack.type) === AttackType.MELEE &&
    hasTrait(attack, 'thrown') &&
    rangeBands(attack.range, rules) !== null;

/** A thrown melee weapon used beyond the reach is a ranged attack */
export function isThrownAtRange(
    attacker: BattleParticipant,
    attack: BattleAttack,
    target: BattleParticipant,
    ctx: {
        map: BattleMapConfig | null | undefined;
        rules: Ruleset;
        reach: ReachRules | undefined;
    }
): boolean {
    if (
        !ctx.map ||
        !attacker.battleData.position ||
        !target.battleData.position ||
        !isThrownMelee(attack, ctx.rules)
    )
        return false;

    return (
        participantDistance(attacker, target, gridOf(ctx.map)) >
        meleeReachCells(attacker, attack, ctx.reach)
    );
}

export function rangeDisadvantageReasons(
    map: BattleMapConfig | null | undefined,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attack: BattleAttack,
    target: BattleParticipant,
    rules: Ruleset,
    reachRules: ReachRules | undefined
): LogLine[] {
    if (
        !map ||
        !reachRules?.rangedPenalties(attacker) ||
        !attacker.battleData.position ||
        !target.battleData.position
    )
        return [];

    const grid = gridOf(map);

    const distance = participantDistance(attacker, target, grid);

    const thrown = isThrownAtRange(attacker, attack, target, {
        map,
        rules,
        reach: reachRules,
    });

    if (attackKindOf(attack.type) !== AttackType.RANGED && !thrown) return [];

    const reasons: LogLine[] = [];

    const bands = rangeBands(attack.range, rules);

    if (bands && distance > bands.normal)
        reasons.push(textRef('battleLog.rollMode.farRange'));

    const engaged = participants.some(
        (p) =>
            isHostile(map, attacker, p) &&
            isOnMap(p) &&
            !hasEffectMarker(p, EffectMarker.SKIP_ACTION) &&
            isAdjacentOnMap(map, attacker, p) &&
            modeEngages(map, attacker, p)
    );

    if (engaged && !thrown)
        reasons.push(textRef('battleLog.rollMode.enemyNear'));

    return reasons;
}

const behindWall = (
    map: BattleMapConfig,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    targets: BattleParticipant[]
) =>
    targets.some((t) => lineOfFire(map, participants, attacker, t).wallBlocked);

export function attackReachError(
    map: BattleMapConfig | null,
    participants: BattleParticipant[],
    attacker: BattleParticipant,
    attack: BattleAttack,
    targets: BattleParticipant[],
    rules: Ruleset,
    reachRules: ReachRules | undefined
): LogLine | null {
    if (!map || !attacker.battleData.position) return null;

    const grid = gridOf(map);

    const distanceTo = (p: BattleParticipant) =>
        participantDistance(attacker, p, grid);

    const placed = targets.filter((t) => t.battleData.position);

    const penalties = reachRules?.rangedPenalties(attacker) ?? false;

    if (attackKindOf(attack.type) === AttackType.MELEE) {
        const reach = meleeReachCells(attacker, attack, reachRules);

        const bands =
            penalties && isThrownMelee(attack, rules)
                ? rangeBands(attack.range, rules)
                : null;

        const tooFar = placed.find((t) => distanceTo(t) > reach);

        if (tooFar) {
            if (!bands) return textRef(REJECT.targetNotNear);

            if (placed.some((t) => distanceTo(t) > bands.long))
                return textRef(REJECT.targetOutOfAttackRange);

            return (
                modeTargetHiddenText(
                    map,
                    attacker,
                    placed,
                    cellFeetOf(rules),
                    participants
                ) ??
                (behindWall(map, participants, attacker, placed)
                    ? textRef(REJECT.targetBehindWall)
                    : null)
            );
        }

        const modeBlocked = placed
            .map((t) => modeMeleeBlockedText(map, attacker, t))
            .find(Boolean);

        if (modeBlocked) return modeBlocked;

        return placed.some(
            (t) => !wallsAllowSight(map, attacker, t, cellFeetOf(rules))
        )
            ? textRef(REJECT.targetNotNear)
            : null;
    }

    const engaged =
        !penalties &&
        !attack.ignoresEngagement &&
        participants.some(
            (p) =>
                isHostile(map, attacker, p) &&
                isOnMap(p) &&
                isAdjacentOnMap(map, attacker, p) &&
                modeEngages(map, attacker, p)
        );

    if (engaged) return textRef(REJECT.enemyNearNoShoot);

    const range = attackRangeCells(attack.range, rules);

    if (range !== null && placed.some((t) => distanceTo(t) > range))
        return textRef(REJECT.targetOutOfAttackRange);

    const hidden = modeTargetHiddenText(
        map,
        attacker,
        placed,
        cellFeetOf(rules),
        participants
    );

    if (hidden) return hidden;

    return behindWall(map, participants, attacker, placed)
        ? textRef(REJECT.targetBehindWall)
        : null;
}
