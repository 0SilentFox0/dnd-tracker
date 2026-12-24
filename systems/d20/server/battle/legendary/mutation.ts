import {
    type AbilityOption,
    type AbilityRun,
    type LegendaryDeps,
    type LegendaryOptionBody,
    poolCounter,
    sceneOf,
    strikeIn,
} from './common';
import { performAbility, performAttack, performSpell } from './perform';

import { getCachedSummonPool } from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    cooldownLeft,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/usage';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { sceneActionsOf } from '@/lib/utils/battle/actions/access';
import { currentOf } from '@/lib/utils/battle/common/control';
import { adjacencyOf } from '@/lib/utils/battle/grid/adjacency';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    battleActionToEvent,
    BattleRuleError,
    ruleErrorOf,
    systemEvent,
} from '@/lib/utils/battle/store';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import {
    legendaryAbilities,
    legendaryBlocker,
    legendaryCostOf,
    spendLegendary,
} from '@/systems/d20/rules/legendary/options';
import type { LegendaryActionBody } from '@/systems/d20/rules/legendary/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

type OperationDeps = Pick<LegendaryDeps, 'spell'> & Partial<LegendaryDeps>;

export function createLegendaryMutation({
    spell,
    loadPool = getCachedSummonPool,
}: OperationDeps) {
    return async (
        ctx: BattleMutationContext,
        body: LegendaryActionBody
    ): Promise<MutationResult> => {
        if (!ctx.isDM)
            throw new BattleAccessError(
                403,
                API_ERRORS.BATTLE_LEGENDARY_DM_ONLY
            );

        const actor = findParticipant(ctx.participants, body.participantId);

        if (!actor)
            throw new BattleAccessError(
                404,
                API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE
            );

        const { option } = body;

        return option.kind === 'attack'
            ? runBasicAttack(ctx, actor, option)
            : runAbilityOption(ctx, actor, option, { spell, loadPool });
    };
}

function assertLegendaryAllowed(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    cost: number
): void {
    const blocker = legendaryBlocker(actor, currentOf(ctx), cost);

    if (blocker) throw ruleErrorOf('action_rejected', blocker);
}

function runBasicAttack(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    option: Extract<LegendaryOptionBody, { kind: 'attack' }>
): MutationResult {
    const { id, name } = actor.basicInfo;

    const { round } = ctx.scene;

    assertLegendaryAllowed(ctx, actor, 1);

    const out = strikeIn(ctx, id, option.attackIndex, option.targetId);

    const participants = updateParticipant(out.participants, id, (p) =>
        spendLegendary(p, 1)
    );

    const after = findParticipant(participants, id) ?? actor;

    return {
        participants,
        pending: ctx.pending,
        ...sceneOf(ctx, out.sceneState),
        events: [
            systemEvent(
                round,
                textRef('battleD20.legendary.log.action', {
                    name,
                    attack: out.attackName,
                    counter: poolCounter(after),
                })
            ),
            battleActionToEvent(out.action),
        ],
    };
}

function assertUsable(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    ability: ResolvedAbility,
    targetIds: string[]
): void {
    if (!withinCountLimits(actor, ability))
        throw new BattleRuleError(
            'ability_limit',
            API_ERRORS.BATTLE_USES_EXHAUSTED
        );

    const wait = cooldownLeft(actor, ability, ctx.scene.round);

    if (wait > 0)
        throw new BattleRuleError(
            'ability_limit',
            API_ERRORS.ABILITY_COOLDOWN,
            { rounds: wait }
        );

    if (
        ability.condition &&
        !evaluateCondition(ability.condition, {
            owner: actor,
            event: {
                type: 'action',
                actorId: actor.basicInfo.id,
                abilityKey: ability.key,
                targetIds,
            },
            participants: ctx.participants,
            sourceId: ability.source.id,
            adjacent: adjacencyOf(ctx.meta.map),
        })
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_ABILITY_CONDITION_UNMET
        );
}

async function runAbilityOption(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    option: AbilityOption,
    deps: LegendaryDeps
): Promise<MutationResult> {
    const { round } = ctx.scene;

    const scene = option.kind !== 'ability';

    const sceneActions = sceneActionsOf(ctx.meta.rules);

    const ability = (
        scene ? sceneActions.abilities(actor) : legendaryAbilities(actor)
    ).find((a) => a.key === option.abilityKey);

    if (!ability)
        throw new BattleRuleError(
            'action_rejected',
            D20_ERRORS.LEGENDARY_UNKNOWN
        );

    const cost = legendaryCostOf(ability);

    if (scene) {
        const blocker = sceneActions.blocker(actor, round, ability.key);

        if (blocker) throw ruleErrorOf('action_rejected', blocker);
    } else assertLegendaryAllowed(ctx, actor, cost);

    assertUsable(ctx, actor, ability, option.targetIds ?? []);

    const run: AbilityRun = {
        ctx,
        actor,
        option,
        ability,
        scene,
        spend: (p) =>
            scene
                ? sceneActions.spend(p, round, ability.key)
                : spendLegendary(p, cost),
        deps,
    };

    if (ability.perform?.kind === 'spell')
        return performSpell(run, ability.perform.spellId);

    if (ability.perform?.kind === 'attack')
        return performAttack(run, ability.perform.attack);

    return performAbility(run);
}
