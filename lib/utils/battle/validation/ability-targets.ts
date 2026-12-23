import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    findParticipant,
    isActive,
    isAirborne,
} from '@/lib/utils/abilities/engine/core/participants';
import { targetConditionMet } from '@/lib/utils/abilities/registry/condition-known-at-use';
import {
    deadTargetRules,
    isEligibleDeadTarget,
} from '@/lib/utils/abilities/target-rules';
import { isHostile, modeTargetHiddenText } from '@/lib/utils/battle/modes/engine';
import { canInteract } from '@/lib/utils/battle/participant/off-map';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { bonusTargetSide, needsBonusTarget } from '@/lib/utils/battle/view';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export const abilityMaxTargets = (a: ResolvedAbility): number =>
    a.maxTargets ?? 1;

export function assertAbilityTargets(
    ability: ResolvedAbility,
    ps: BattleParticipant[],
    rawTargetIds: string[],
    ctx: {
        owner?: BattleParticipant;
        onMap?: boolean;
        map?: BattleMapConfig | null;
        /** Targets the player cannot see: answered like unknown ones */
        unseen?: ReadonlySet<string>;
    } = {}
): string[] {
    const { owner, onMap = false, map, unseen } = ctx;

    const targetIds = [...new Set(rawTargetIds)];

    if (targetIds.length > abilityMaxTargets(ability))
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.ABILITY_TOO_MANY_TARGETS
        );

    const targets = targetIds.map((id) =>
        unseen?.has(id) ? undefined : findParticipant(ps, id)
    );

    if (targets.some((t) => !t))
        throw new BattleRuleError('invalid_target', API_ERRORS.NOT_FOUND);

    if (targets.some((t) => t && isAirborne(t)))
        throw new BattleRuleError('invalid_target', API_ERRORS.TARGET_AIRBORNE);

    if (owner && targets.some((t) => t && !canInteract(owner, t)))
        throw new BattleRuleError('invalid_target', REJECT.targetOffMap);

    const hidden =
        owner && map
            ? modeTargetHiddenText(
                  map,
                  owner,
                  targets.filter((t) => !!t),
                  ps
              )
            : null;

    if (hidden) throw ruleErrorOf('invalid_target', hidden);

    if (targets.length === 0 && needsBonusTarget(ability, onMap)) {
        throw new BattleRuleError(
            'invalid_target',
            deadTargetRules(ability).requiresDead
                ? API_ERRORS.BONUS_TARGET_MUST_BE_DEAD
                : API_ERRORS.ABILITY_TARGET_REQUIRED
        );
    }

    const rules = deadTargetRules(ability);

    if (rules.requiresDead) {
        for (const t of targets) {
            if (t && isActive(t))
                throw new BattleRuleError(
                    'invalid_target',
                    API_ERRORS.BONUS_TARGET_MUST_BE_DEAD
                );

            if (t && !isEligibleDeadTarget(rules, t, owner))
                throw new BattleRuleError(
                    'invalid_target',
                    API_ERRORS.ABILITY_TARGET_INVALID
                );
        }
    }

    if (
        !rules.requiresDead &&
        owner &&
        bonusTargetSide(ability) === ParticipantSide.ENEMY &&
        targets.some((t) => t && !isHostile(map, owner, t))
    ) {
        throw new BattleRuleError(
            'invalid_target',
            API_ERRORS.ABILITY_TARGET_INVALID
        );
    }

    if (!rules.requiresDead && owner && ability.targetSide) {
        for (const t of targets) {
            if (!t) continue;

            const wrongSide =
                (ability.targetSide === 'enemy' && !isHostile(map, owner, t)) ||
                ((ability.targetSide === 'ally' ||
                    ability.targetSide === 'allyOrSelf') &&
                    isHostile(map, owner, t));

            if (
                wrongSide ||
                !isActive(t) ||
                (ability.targetSide !== 'any' &&
                    ability.targetSide !== 'allyOrSelf' &&
                    t.basicInfo.id === owner.basicInfo.id)
            )
                throw new BattleRuleError(
                    'invalid_target',
                    API_ERRORS.ABILITY_TARGET_INVALID
                );
        }
    }

    if (!rules.requiresDead && owner) {
        const selfAimed =
            ability.targetSide === 'allyOrSelf' || ability.targetSide === 'any';

        const aimed = targets.length || !selfAimed ? targets : [owner];

        if (aimed.some((t) => t && !targetConditionMet(ability, owner, t)))
            throw new BattleRuleError(
                'invalid_target',
                API_ERRORS.ABILITY_TARGET_INVALID
            );
    }

    return targetIds;
}

export function toggleAbilityTarget(
    selected: string[],
    id: string,
    max: number
): string[] {
    if (selected.includes(id)) return selected.filter((x) => x !== id);

    return selected.length >= max ? selected : [...selected, id];
}
