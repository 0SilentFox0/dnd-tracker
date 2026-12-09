import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/text-ref';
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
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import {
    type ActorScope,
    requireActor,
} from '@/lib/utils/battle/common/control';
import { hasTrait } from '@/lib/utils/battle/common/weapon-trait';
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
import type { BattleMapConfig } from '@/types/battle-grid';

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
    offHand?: boolean;
    useInspiration?: boolean;
    cunningStrike?: StrikeRiderEffect[];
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
    ...args: Parameters<typeof pickAttack>
): BattleAttack | undefined {
    const found = pickAttack(...args);

    return found && effectiveAttack(args[0], found);
}

function pickAttack(
    attacker: BattleParticipant,
    attackId: string | undefined,
    offHand?: boolean
): BattleAttack | undefined {
    const { attacks } = attacker.battleData;

    if (offHand) {
        const named = attackId
            ? attacks.find((a) => a.id === attackId || a.name === attackId)
            : undefined;

        return named?.hand === 'off'
            ? named
            : attacks.find((a) => a.hand === 'off');
    }

    return (
        (attackId
            ? attacks.find((a) => a.id === attackId || a.name === attackId)
            : undefined) ?? attacks.find((a) => a.hand !== 'off')
    );
}

export { assertAttackAllowed };

function assertOffHand(
    attacker: BattleParticipant,
    attack: BattleAttack,
    rules: Ruleset
): void {
    const free = ruleSystemOf(rules).combat.secondaryAttack?.free?.(
        attacker,
        attack,
        0
    );

    if (attacker.actionFlags.hasUsedBonusAction && !free)
        throw new BattleRuleError('action_used', API_ERRORS.BONUS_ACTION_USED);

    if (!ruleSystemOf(rules).combat.secondaryAttack?.ready(attacker))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NEEDS_ATTACK
        );

    if (hasTrait(attack, 'twoHanded'))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_TWO_HANDED
        );

    if (attackKindOf(attack.type) !== AttackType.MELEE)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NOT_MELEE
        );

    if (!hasTrait(attack, 'light'))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NOT_LIGHT
        );
}

export function assertMainHandWeapon(attack: BattleAttack): void {
    if (attack.hand === 'off')
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NEEDS_ATTACK
        );
}

export function assertMainHandAvailable(
    attacker: BattleParticipant,
    attack: BattleAttack | undefined
): void {
    if (
        attacker.actionFlags.hasUsedAction &&
        !hasPoolAttack(attacker) &&
        !(attack && canAttackWithBound(attacker, attack))
    )
        throw hasBoundAttack(attacker)
            ? new BattleRuleError(
                  'action_rejected',
                  API_ERRORS.BOUND_ATTACK_WEAPON
              )
            : new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    // Extra Attack swings belong to the already-spent action, not the restricted one.
    const restricted = hasPoolAttack(attacker)
        ? null
        : restrictedActionBlock(attacker, 'attack1');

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

    if (
        data.offHand &&
        !ruleSystemOf(rules).combat.secondaryAttack?.allowed(attacker)
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.OFF_HAND_NOT_ALLOWED
        );

    const attack = findAttack(attacker, data.attackId, data.offHand);

    const mainHand = !data.offHand;

    if (mainHand) assertMainHandAvailable(attacker, attack);

    if (!attack)
        throw new BattleRuleError(
            'action_rejected',
            data.offHand
                ? API_ERRORS.NO_OFF_HAND_WEAPON
                : REJECT.noAttackAvailable
        );

    if (ruleSystemOf(rules).combat.attackBlocked?.(attacker, attack, rules))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.ATTACK_HAND_DISABLED
        );

    if (data.offHand) assertOffHand(attacker, attack, rules);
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

    if (data.cunningStrike?.length) {
        const { rejected } = ruleSystemOf(rules).combat.attack?.hitRiders?.({
            attacker,
            round: 0,
            effects: data.cunningStrike,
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
