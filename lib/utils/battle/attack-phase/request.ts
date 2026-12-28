import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isAirborne,
} from '@/lib/utils/abilities/engine/core/participants';
import type { StrikeRiderEffect } from '@/lib/utils/abilities/schema';
import { assertAttackAllowed } from '@/lib/utils/battle/attack/assert-allowed';
import {
    canAttackWithBound,
    hasBoundAttack,
    hasPoolAttack,
} from '@/lib/utils/battle/attack/attacks-left';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import {
    type ActorScope,
    requireActor,
} from '@/lib/utils/battle/common/control';
import { blockOf } from '@/lib/utils/battle/economy/access';
import { ATTACK_COST } from '@/lib/utils/battle/economy/costs';
import { economyRefusal } from '@/lib/utils/battle/economy/refusal';
import { restrictedActionBlock } from '@/lib/utils/battle/participant/restricted-actions';
import {
    BattleAccessError,
    BattleRuleError,
    ruleErrorOf,
} from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface AttackRequest {
    attackerId: string;
    targetId?: string;
    targetIds?: string[];
    attackId?: string;
    d20Roll?: number;
    attackRoll?: number;
    attackRolls?: number[];
    serverRoll?: boolean;
    secondRolls?: (number | null)[];
    advantageRoll?: number;
    disadvantageRoll?: number;
    rollMode?: 'normal' | 'advantage' | 'disadvantage';
    damageRolls: number[];
    /** A second attack with another weapon, by the rules of `combat.secondaryAttack` */
    secondary?: boolean;
    rerollToken?: boolean;
    riders?: StrikeRiderEffect[];
    /** Already parsed by the system's `schemas.attackInput` */
    system?: SystemSlot;
}

export function requestedTargetIds(
    data: Pick<AttackRequest, 'targetId' | 'targetIds'>
): string[] {
    if (data.targetIds?.length) return data.targetIds;

    return data.targetId ? [data.targetId] : [];
}

export function findAttack(
    attacker: BattleParticipant,
    attackId: string | undefined
): BattleAttack | undefined {
    const { attacks } = attacker.battleData;

    const found =
        (attackId
            ? attacks.find((a) => a.id === attackId || a.name === attackId)
            : undefined) ?? attacks.find((a) => a.hand !== 'off');

    return found && effectiveAttack(attacker, found);
}

/** The attack the request means: the main one, or the second one the system picks */
export function requestedAttack(
    attacker: BattleParticipant,
    data: Pick<AttackRequest, 'attackId' | 'secondary'>,
    rules: Ruleset
): BattleAttack | undefined {
    if (!data.secondary) return findAttack(attacker, data.attackId);

    const second = ruleSystemOf(rules).combat.secondaryAttack?.pick(
        attacker.battleData.attacks,
        data.attackId
    );

    return second && effectiveAttack(attacker, second);
}

export { assertAttackAllowed };

export function assertMainHandWeapon(attack: BattleAttack): void {
    if (attack.hand === 'off')
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NEEDS_ATTACK
        );
}

export function assertMainHandAvailable(
    attacker: BattleParticipant,
    attack: BattleAttack | undefined,
    rules: Ruleset
): void {
    const block = blockOf(attacker, ATTACK_COST, rules);

    if (
        block &&
        !hasPoolAttack(attacker) &&
        !(attack && canAttackWithBound(attacker, attack))
    )
        throw hasBoundAttack(attacker)
            ? new BattleRuleError(
                  'action_rejected',
                  API_ERRORS.BOUND_ATTACK_WEAPON
              )
            : ruleErrorOf(
                  'action_used',
                  economyRefusal(
                      block,
                      API_ERRORS.ACTION_USED,
                      ATTACK_COST,
                      rules
                  )
              );

    // Extra Attack swings belong to the already-spent action, not the restricted one.
    const restricted = hasPoolAttack(attacker)
        ? null
        : restrictedActionBlock(attacker, 'attack1', rules);

    if (restricted) throw ruleErrorOf('action_rejected', restricted);
}

export interface ValidatedAttackRequest {
    attacker: BattleParticipant;
    attack: BattleAttack;
    targetIds: string[];
    chosenTargets: BattleParticipant[];
    singleRoll: number | undefined;
    usePerTargetRolls: boolean;
}

export function validateAttackRequest(
    scope: ActorScope,
    data: AttackRequest,
    rules: Ruleset,
    map?: BattleMapConfig | null
): ValidatedAttackRequest {
    const order = scope.participants;

    const maxRoll = ruleSystemOf(rules).combat.dice;

    if (
        [data.d20Roll, data.attackRoll, ...(data.attackRolls ?? [])].some(
            (roll) => roll != null && roll > maxRoll
        )
    ) {
        throw new BattleRuleError('invalid_dice', API_ERRORS.ROLL_OUT_OF_RANGE);
    }

    const singleRoll = data.d20Roll ?? data.attackRoll;

    const targetIds = requestedTargetIds(data);

    const chosenTargets = [...new Set(targetIds)].flatMap(
        (id) => findParticipant(order, id) ?? []
    );

    const usePerTargetRolls =
        Array.isArray(data.attackRolls) &&
        data.attackRolls.length === chosenTargets.length;

    if (!singleRoll && !usePerTargetRolls && !data.serverRoll) {
        throw new BattleRuleError('action_rejected', REJECT.rollRequired);
    }

    const attacker = requireActor(scope, data.attackerId, {
        missing: REJECT.attackerMissing,
        forbidden: REJECT.attackForbidden,
        inactive: { code: 'action_rejected', message: REJECT.attackerInactive },
    });

    if (chosenTargets.length === 0)
        throw new BattleAccessError(404, REJECT.noTargetsInBattle);

    if (chosenTargets.some(isAirborne))
        throw new BattleRuleError('invalid_target', API_ERRORS.TARGET_AIRBORNE);

    if (order[scope.scene.turnIndex]?.basicInfo.id !== attacker.basicInfo.id) {
        throw new BattleRuleError('action_rejected', REJECT.notAttackerTurn);
    }

    if (data.system)
        ruleSystemOf(rules).combat.input?.assert(data.system, {
            kind: 'attack',
            actor: attacker,
            targetCount: chosenTargets.length,
        });

    const { secondaryAttack } = ruleSystemOf(rules).combat;

    if (data.secondary && !secondaryAttack?.allowed(attacker))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NOT_ALLOWED
        );

    const attack = requestedAttack(attacker, data, rules);

    if (!data.secondary) assertMainHandAvailable(attacker, attack, rules);

    if (!attack)
        throw new BattleRuleError(
            'action_rejected',
            data.secondary
                ? API_ERRORS.NO_OFF_HAND_WEAPON
                : REJECT.noAttackAvailable
        );

    if (ruleSystemOf(rules).combat.attackBlocked?.(attacker, attack, rules))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.ATTACK_HAND_DISABLED
        );

    if (data.secondary) secondaryAttack?.assert(attacker, attack, rules);
    else assertMainHandWeapon(attack);

    assertAttackAllowed(attacker, attack, chosenTargets, order);

    ruleSystemOf(rules).combat.assertAction?.({
        kind: 'attack',
        actor: attacker,
        attack,
        targets: chosenTargets,
        participants: order,
        map,
        rules,
    });

    if (data.riders?.length) {
        const { rejected } = ruleSystemOf(rules).combat.attack?.hitRiders?.({
            attacker,
            round: 0,
            effects: data.riders,
        }) ?? { rejected: textRef(REJECT.cunningUnavailable) };

        if (rejected) throw ruleErrorOf('action_rejected', rejected);
    }

    return {
        attacker,
        attack,
        targetIds,
        chosenTargets,
        singleRoll,
        usePerTargetRolls,
    };
}
