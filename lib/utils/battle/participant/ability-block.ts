import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    cooldownLeft,
    poolAffordable,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/run/usage';
import { blockOf } from '@/lib/utils/battle/economy/access';
import { costOfAbility } from '@/lib/utils/battle/economy/costs';
import { economyRefusal } from '@/lib/utils/battle/economy/refusal';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import {
    banishedActionBlock,
    fallsInMain,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import { BattleRuleError, ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { usableAbilities } from '@/lib/utils/battle/view/dock/ability-options';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export type AbilityUseTrigger = 'action' | 'bonusAction';

/** Costs neither the action nor the bonus action */
export const isFreeAbility = (ability: ResolvedAbility): boolean =>
    ability.effects.some((e) => e.kind === 'grantAction' && e.free);

function spentBlock(
    p: BattleParticipant,
    cost: ActionCost,
    rules: Ruleset
): BattleRuleError | null {
    const block = blockOf(p, cost, rules);

    if (!block) return null;

    const spent =
        cost.kind === 'main'
            ? API_ERRORS.ACTION_USED
            : REJECT.bonusActionUsed;

    return ruleErrorOf(
        'action_used',
        economyRefusal(block, spent, cost, rules)
    );
}

/** Why the participant cannot use the ability now; asked by the server, the action tiles and the auto end of a turn */
export function abilityBlock(
    p: BattleParticipant,
    ability: ResolvedAbility,
    round: number,
    rules: Ruleset
): BattleRuleError | null {
    const trigger = ability.trigger.event as AbilityUseTrigger;

    if (!isFreeAbility(ability)) {
        const cost = costOfAbility(ability);

        const spent = spentBlock(p, cost, rules);

        if (spent) return spent;

        const restricted = fallsInMain(cost, rules, trigger === 'action')
                ? restrictedActionBlock(p, 'ability', rules, cost)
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
    round: number,
    rules: Ruleset
): ResolvedAbility[] =>
    usableAbilities(p, trigger, round).filter(
        (a) => !abilityBlock(p, a, round, rules)
    );

/** Whether one of the usable abilities is free and ready, so its tile stays with the turn's cost spent */
export const hasFreeReady = (
    p: BattleParticipant,
    abilities: ResolvedAbility[],
    round: number,
    rules: Ruleset
): boolean =>
    abilities.some(
        (a) => isFreeAbility(a) && !abilityBlock(p, a, round, rules)
    );
