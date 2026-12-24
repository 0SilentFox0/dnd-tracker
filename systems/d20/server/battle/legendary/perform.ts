import {
    type AbilityRun,
    poolCounter,
    sceneOf,
    strikeIn,
} from './common';

import { type AppMessageKey, joinLines, textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import { recordUse } from '@/lib/utils/abilities/engine/core/usage';
import { logFields } from '@/lib/utils/battle/log/lines';
import { abilityRunContext } from '@/lib/utils/battle/pipeline/ability-use';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    battleActionToEvent,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import { abilityOnMap } from '@/lib/utils/battle/view';
import { rngOf } from '@/lib/utils/common/rng';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import type { LogLine } from '@/types/text';

export const legendaryLogKey = (
    verb: 'use' | 'run',
    kind: string | null
): AppMessageKey =>
    (kind &&
        (moduleVocab('legendaryKinds').find((k) => k.id === kind)?.log?.[
            verb
        ] as AppMessageKey | undefined)) ||
    `battleD20.legendary.log.${verb}`;

export function performSpell(
    { ctx, actor, option, ability, scene, deps }: AbilityRun,
    spellId: string
): Promise<MutationResult> {
    if (!scene)
        throw new BattleRuleError(
            'action_rejected',
            D20_ERRORS.LEGENDARY_VIA_SPELL
        );

    return deps.spell(
        ctx,
        {
            casterId: actor.basicInfo.id,
            spellId,
            legendaryKey: ability.key,
            targetIds: option.targetIds ?? [],
            diceRolls: [],
        },
        undefined,
        { serverRolls: true }
    );
}

export function performAttack(
    { ctx, actor, option, ability, scene, spend }: AbilityRun,
    attackName: string
): MutationResult {
    const { id, name } = actor.basicInfo;

    const { round } = ctx.scene;

    const attackIndex = actor.battleData.attacks.findIndex(
        (a) => a.name.toLocaleLowerCase() === attackName.toLocaleLowerCase()
    );

    if (attackIndex < 0)
        throw new BattleRuleError(
            'action_rejected',
            D20_ERRORS.LEGENDARY_ATTACK_MISSING
        );

    if (option.targetIds?.length !== 1)
        throw new BattleRuleError(
            'invalid_target',
            D20_ERRORS.LEGENDARY_ONE_TARGET
        );

    const out = strikeIn(ctx, id, attackIndex, option.targetIds[0]);

    const participants = updateParticipant(out.participants, id, (p) =>
        spend(recordUse(p, ability.key, round, ability.limits?.pool))
    );

    return {
        participants,
        pending: ctx.pending,
        ...sceneOf(ctx, out.sceneState),
        events: [
            systemEvent(
                round,
                textRef(legendaryLogKey('use', scene ? option.kind : null), {
                    name,
                    ability: ability.name,
                    attack: out.attackName,
                })
            ),
            battleActionToEvent(out.action),
        ],
    };
}

export async function performAbility({
    ctx,
    actor,
    option,
    ability,
    scene,
    spend,
    deps,
}: AbilityRun): Promise<MutationResult> {
    const { id, name } = actor.basicInfo;

    const { round } = ctx.scene;

    const targetIds = assertAbilityTargets(
        ability,
        ctx.participants,
        option.targetIds ?? [],
        {
            owner: actor,
            onMap: abilityOnMap(ctx.meta.map, actor),
            map: ctx.meta.map,
        }
    );

    const run = runAbilities(
        ctx.participants,
        { type: 'action', actorId: id, abilityKey: ability.key, targetIds },
        abilityRunContext(ctx)
    );

    const summoned = await applyAbilitySummons(run.summons, run.participants, {
        campaignId: ctx.scene.campaignId,
        battleId: ctx.scene.id,
        rng: rngOf(ctx),
        rules: ctx.meta.rules,
        deps,
    });

    const participants = updateParticipant(summoned.order, id, spend);

    const after = findParticipant(participants, id) ?? actor;

    const parts: LogLine[] = run.fired.length
        ? [...run.messages, ...summoned.messages]
        : [textRef('battleLog.ability.noEffect', { name: ability.name })];

    const legendaryText = logFields(
        textRef(legendaryLogKey('run', scene ? option.kind : null), {
            name,
            ability: ability.name,
            counter: poolCounter(after),
            text: joinLines(parts, ' | '),
        })
    );

    return {
        participants,
        pending: ctx.pending,
        events: [
            {
                type: 'ability',
                round,
                actorId: id,
                resultText: legendaryText.resultText,
                details: {
                    actorName: name,
                    actorSide: actor.basicInfo.side,
                    actionDetails: {
                        abilityKey: ability.key,
                        skillName: ability.name,
                    },
                    ...(legendaryText.log && { log: legendaryText.log }),
                },
            },
        ],
    };
}
