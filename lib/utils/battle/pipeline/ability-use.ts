import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    resolvedAbilitiesOf,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import {
    conditionKnownAtUse,
    selfHpConditionMet,
} from '@/lib/utils/abilities/registry/condition-known-at-use';
import { conditionRequiresStill } from '@/lib/utils/abilities/registry/condition-needs';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { sceneActionsOf } from '@/lib/utils/battle/actions/access';
import { canActNow, currentOf } from '@/lib/utils/battle/common/control';
import { adjacencyOf } from '@/lib/utils/battle/grid/reach/adjacency';
import { lineText, logFields } from '@/lib/utils/battle/log/lines';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant';
import {
    abilityBlock,
    type AbilityUseTrigger,
    isFreeAbility,
} from '@/lib/utils/battle/participant/ability-block';
import { spendKeepingNew } from '@/lib/utils/battle/participant/own-action';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError, BattleRuleError } from '@/lib/utils/battle/store';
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
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export type { AbilityUseTrigger };

export interface AbilityUseRequest {
    participantId: string;
    abilityKey: string;
    targetIds: string[];
    targetCell?: GridPoint;
}

const spendOf =
    (trigger: AbilityUseTrigger, { meta }: BattleMutationContext) =>
    (p: BattleParticipant): BattleParticipant =>
        trigger === 'action'
            ? applyMainActionUsed(p, meta.rules, 'ability')
            : applyBonusActionUsed(p, meta.rules, 'ability');

const blockOf = (
    p: BattleParticipant,
    ability: ResolvedAbility,
    { scene, meta }: BattleMutationContext
) => abilityBlock(p, ability, scene.round, meta.rules);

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

    const block = blockOf(participant, ability, ctx);

    if (block) throw block;

    const free = isFreeAbility(ability);

    // an action is spent before the effects, so that what they grant is kept
    const spendFirst = trigger === 'action';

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
        spendFirst && !free
            ? updateParticipant(ctx.participants, id, spendOf(trigger, ctx))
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
        spendFirst || free
            ? summoned.order
            : spentAfter(summoned.order, participant, spendOf(trigger, ctx));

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
