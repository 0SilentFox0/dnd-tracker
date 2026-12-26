import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    isActive,
    resolvedAbilitiesOf,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import {
    cooldownLeft,
    poolAffordable,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/usage';
import {
    conditionKnownAtUse,
    selfHpConditionMet,
} from '@/lib/utils/abilities/registry/condition-known-at-use';
import { conditionRequiresStill } from '@/lib/utils/abilities/registry/condition-needs';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { sceneActionsOf } from '@/lib/utils/battle/actions/access';
import { canActNow, currentOf } from '@/lib/utils/battle/common/control';
import { adjacencyOf } from '@/lib/utils/battle/grid/adjacency';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant';
import { spendKeepingNew } from '@/lib/utils/battle/participant/own-action';
import {
    banishedActionBlock,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
import { ruleErrorOf } from '@/lib/utils/battle/store/errors';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    applyAbilitySummons,
    type SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { assertCanAct } from '@/lib/utils/battle/turn';
import { assertAbilityAim } from '@/lib/utils/battle/validation/ability-aim';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import { abilityOnMap } from '@/lib/utils/battle/view';
import { emittersFor } from '@/lib/utils/battle/vision/light-sources';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

export type AbilityUseTrigger = 'action' | 'bonusAction';

export interface AbilityUseRequest {
    participantId: string;
    abilityKey: string;
    targetIds: string[];
    targetCell?: GridPoint;
}

const USAGE: Record<
    AbilityUseTrigger,
    {
        used: (p: BattleParticipant) => boolean;
        error: { code: 'action_used'; message: string };
        spendFirst: boolean;
    }
> = {
    action: {
        used: (p) => p.actionFlags.hasUsedAction,
        error: { code: 'action_used', message: API_ERRORS.ACTION_USED },
        spendFirst: true,
    },
    bonusAction: {
        used: (p) => p.actionFlags.hasUsedBonusAction,
        error: { code: 'action_used', message: REJECT.bonusActionUsed },
        spendFirst: false,
    },
};

const spend: Record<
    AbilityUseTrigger,
    (p: BattleParticipant) => BattleParticipant
> = {
    action: applyMainActionUsed,
    bonusAction: applyBonusActionUsed,
};

/** Spends after the effects, keeping what they gave the user */
const spentAfter = (
    order: BattleParticipant[],
    user: BattleParticipant,
    cost: (p: BattleParticipant) => BattleParticipant
): BattleParticipant[] =>
    updateParticipant(order, user.basicInfo.id, (p) =>
        spendKeepingNew(p, cost, user.battleData.activeEffects)
    );

export const abilityRunContext = (
    ctx: BattleMutationContext
): AbilityRunContext => ({
    round: ctx.scene.round,
    rng: rngOf(ctx),
    map: ctx.meta.map,
    rules: ctx.meta.rules,
});

export async function runAbilityUse(
    ctx: BattleMutationContext,
    req: AbilityUseRequest,
    trigger: AbilityUseTrigger,
    deps: SummonDeps
): Promise<MutationResult> {
    const participant = findParticipant(ctx.participants, req.participantId);

    if (!participant)
        throw new BattleAccessError(
            404,
            API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
        );

    if (!canActNow(ctx, participant, currentOf(ctx)))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    if (!isActive(participant))
        throw new BattleRuleError('participant_dead', REJECT.cannotAct);

    assertCanAct(ctx, participant.basicInfo.id);

    const ability = resolvedAbilitiesOf(participant).find(
        (a) => a.key === req.abilityKey && a.trigger.event === trigger
    );

    if (!ability)
        throw new BattleRuleError('action_rejected', REJECT.noSuchAbility);

    if (ability.limits?.lair)
        throw new BattleRuleError(
            'action_rejected',
            sceneActionsOf(ctx.meta.rules).rejectKey
        );

    if (ability.limits?.legendaryCost)
        throw new BattleRuleError('action_rejected', REJECT.abilityIsLegendary);

    const usage = USAGE[trigger];

    const free = ability.effects.some(
        (e) => e.kind === 'grantAction' && e.free
    );

    if (!free && usage.used(participant))
        throw new BattleRuleError(usage.error.code, usage.error.message);

    const restricted = free
        ? null
        : trigger === 'action'
          ? restrictedActionBlock(participant, 'ability')
          : banishedActionBlock(participant, 'ability');

    if (restricted) throw ruleErrorOf('action_rejected', restricted);

    if (!poolAffordable(participant, ability))
        throw new BattleRuleError(
            'ability_limit',
            API_ERRORS.ABILITY_POOL_EMPTY
        );

    if (!withinCountLimits(participant, ability))
        throw new BattleRuleError('ability_limit', REJECT.abilityLimit);

    const wait = cooldownLeft(participant, ability, ctx.scene.round);

    if (wait > 0)
        throw new BattleRuleError('ability_limit', REJECT.abilityCooldown, {
            rounds: wait,
        });

    const knownCondition = conditionKnownAtUse(ability.condition);

    const { emitters } = emittersFor(
        knownCondition,
        ctx.participants,
        ctx.meta.map
    );

    const stateUnmet =
        !!knownCondition &&
        (conditionRequiresStill(knownCondition) || !!emitters) &&
        !evaluateCondition(knownCondition, {
            owner: participant,
            event: null,
            participants: ctx.participants,
            adjacent: adjacencyOf(ctx.meta.map),
            ...(emitters && {
                map: ctx.meta.map,
                rules: ctx.meta.rules,
                emitters,
            }),
        });

    if (stateUnmet || !selfHpConditionMet(ability, participant))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_ABILITY_CONDITION_UNMET
        );

    const targetCell = assertAbilityAim(
        ability,
        ctx.meta.map,
        participant,
        req.targetCell,
        ctx.meta.rules
    );

    const targetIds = assertAbilityTargets(
        ability,
        ctx.participants,
        req.targetIds,
        {
            ...ctx.meta,
            owner: participant,
            onMap: abilityOnMap(ctx.meta.map, participant),
        }
    );

    const id = participant.basicInfo.id;

    const order =
        usage.spendFirst && !free
            ? updateParticipant(ctx.participants, id, spend[trigger])
            : ctx.participants;

    const run = runAbilities(
        order,
        {
            type: trigger,
            actorId: id,
            abilityKey: ability.key,
            targetIds,
            ...(targetCell && { targetCell }),
        },
        abilityRunContext(ctx)
    );

    const summoned = await applyAbilitySummons(run.summons, run.participants, {
        campaignId: ctx.scene.campaignId,
        battleId: ctx.scene.id,
        rng: rngOf(ctx),
        rules: ctx.meta.rules,
        deps,
    });

    const participants =
        usage.spendFirst || free
            ? summoned.order
            : spentAfter(summoned.order, participant, spend[trigger]);

    const text = run.fired.length
        ? lineText([...run.messages, ...summoned.messages], ' | ')
        : textRef('battleLog.ability.noEffect', { name: ability.name });

    const abilityText = logFields(text || ability.name);

    return {
        participants,
        pending: ctx.pending,
        events: [
            {
                type: 'ability',
                round: ctx.scene.round,
                actorId: id,
                ...abilityText,
                details: {
                    actorName: participant.basicInfo.name,
                    actorSide: participant.basicInfo.side,
                    actionDetails: {
                        abilityKey: ability.key,
                        skillName: ability.name,
                    },
                    ...(abilityText.log && { log: abilityText.log }),
                },
            },
        ],
    };
}
