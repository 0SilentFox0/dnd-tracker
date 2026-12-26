import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    cooldownLeft,
    poolAffordable,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/run/usage';
import {
    banishedActionBlock,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { usableAbilities } from '@/lib/utils/battle/view/dock/ability-options';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type AbilityUseTrigger = 'action' | 'bonusAction';

/** Costs neither the action nor the bonus action */
export const isFreeAbility = (ability: ResolvedAbility): boolean =>
    ability.effects.some((e) => e.kind === 'grantAction' && e.free);

function spentBlock(
    p: BattleParticipant,
    trigger: AbilityUseTrigger
): BattleRuleError | null {
    if (trigger === 'action')
        return p.actionFlags.hasUsedAction
            ? new BattleRuleError('action_used', API_ERRORS.ACTION_USED)
            : null;

    return p.actionFlags.hasUsedBonusAction
        ? new BattleRuleError('action_used', REJECT.bonusActionUsed)
        : null;
}

/** Why the participant cannot use the ability now; asked by the server, the action tiles and the auto end of a turn */
export function abilityBlock(
    p: BattleParticipant,
    ability: ResolvedAbility,
    round: number
): BattleRuleError | null {
    const trigger = ability.trigger.event as AbilityUseTrigger;

    if (!isFreeAbility(ability)) {
        const spent = spentBlock(p, trigger);

        if (spent) return spent;

        const restricted =
            trigger === 'action'
                ? restrictedActionBlock(p, 'ability')
                : banishedActionBlock(p, 'ability');

        if (restricted) return ruleErrorOf('action_rejected', restricted);
    }

    if (!poolAffordable(p, ability))
        return new BattleRuleError(
            'ability_limit',
            API_ERRORS.ABILITY_POOL_EMPTY
        );

    if (!withinCountLimits(p, ability))
        return new BattleRuleError('ability_limit', REJECT.abilityLimit);

    const wait = cooldownLeft(p, ability, round);

    return wait > 0
        ? new BattleRuleError('ability_limit', REJECT.abilityCooldown, {
              rounds: wait,
          })
        : null;
}

export const readyAbilities = (
    p: BattleParticipant,
    trigger: AbilityUseTrigger,
    round: number
): ResolvedAbility[] =>
    usableAbilities(p, trigger, round).filter(
        (a) => !abilityBlock(p, a, round)
    );

/** Whether one of the usable abilities is free and ready, so its tile stays with the turn's cost spent */
export const hasFreeReady = (
    p: BattleParticipant,
    abilities: ResolvedAbility[],
    round: number
): boolean =>
    abilities.some((a) => isFreeAbility(a) && !abilityBlock(p, a, round));
