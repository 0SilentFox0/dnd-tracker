import { textRef } from '@/lib/i18n/translate/text-ref';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import {
    rollSuppression,
    weakerOf,
} from '@/lib/utils/battle/spell/cast/hit/suppression-roll';
import {
    abilityOf,
    type SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import type { CastCost } from '@/lib/utils/battle/spell/cast/steps/pay-cost';
import type { CastTestPhase } from '@/lib/utils/battle/spell/cast/steps/prepare-cast-test';
import { computeSpellPower } from '@/lib/utils/battle/spell/numbers/power';
import { castingAbilityOf, spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import { clamp } from '@/lib/utils/common/clamp';
import { EXPLODE_SAFETY_CAP, explodeRolls } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export interface BuildCastStateInput {
    params: CastSpellParams;
    phase: CastTestPhase;
    flow: ActionFlow;
    unhiddenCaster: BattleParticipant;
    readyCaster: BattleParticipant;
    baseInfo: SpellCastState['info'];
    chosenLevel: number;
    actionModifiers: SpellCastState['actionModifiers'];
    rng: Rng;
    cost: Pick<CastCost, 'resource' | 'slotKey'>;
}

export function buildCastState(input: BuildCastStateInput): SpellCastState {
    const { params, phase, flow, readyCaster, chosenLevel } = input;

    const { spell, targetIds, castLevel, extensionDamage } = phase;

    const def = spell.definition;

    const exploding = def.casting?.exploding;

    const clientRolls = [...params.diceRolls, ...phase.extraRolls];

    const sides = params.dice?.sides ?? 0;

    const cap = clamp(
        exploding?.max === undefined
            ? EXPLODE_SAFETY_CAP
            : resolveFlat(exploding.max, readyCaster),
        0,
        EXPLODE_SAFETY_CAP
    );

    const exploded =
        exploding && sides > 0
            ? explodeRolls(clientRolls, sides, cap, input.rng)
            : [];

    if (exploded.length)
        flow.messages.push(
            textRef('battleLog.spell.exploded', { count: exploded.length })
        );

    const allRolls = [...clientRolls, ...exploded];

    const suppressionRoll = rollSuppression({
        caster: readyCaster,
        participants: flow.ps,
        groupId: spell.groupId,
        cost: {
            resource: input.cost.resource,
            choice: castChoice(params.rules, spell, input.cost.slotKey),
        },
        rng: input.rng,
    });

    if (suppressionRoll)
        flow.messages.push(
            textRef('battleLog.spell.suppressed', {
                name: readyCaster.basicInfo.name,
                spell: spell.name,
                percent: suppressionRoll.suppression.percent,
                mode: suppressionRoll.fired,
            })
        );

    const leveled = castLevel !== chosenLevel;

    return {
        flow,
        spell,
        caster: input.unhiddenCaster,
        targetIds,
        touchedIds: new Set(targetIds),
        info: leveled ? { ...input.baseInfo, castLevel } : input.baseInfo,
        castLevel,
        chosenCastLevel: leveled ? castLevel : params.castLevel,
        ability: abilityOf(spell),
        grant: params.grant,
        ...(suppressionRoll && { suppressionRoll }),
        power: computeSpellPower({
            caster: readyCaster,
            rules: params.rules,
            groupId: spell.groupId,
            rolls: allRolls,
            participants: flow.ps,
            extra: input.actionModifiers[readyCaster.basicInfo.id],
            addAbilityMod: def.addAbilityMod,
            damageBonus: (def.damageBonus ?? 0) + extensionDamage || undefined,
            spell,
            overcastDamage: extensionDamage,
            rng: input.rng,
            suppression: weakerOf(suppressionRoll),
        }),
        saveDc:
            (def.resolution.kind === 'save' ? def.resolution.dc : undefined) ??
            params.grant?.dc ??
            spellSaveDc(
                params.rules,
                readyCaster,
                castingAbilityOf(
                    readyCaster,
                    spell.id,
                    params.grant?.dcAbility
                )
            ),
        attackBonus: params.grant?.attackBonus,
        extensionDamage,
        castDetails: phase.test?.details,
        castMargin: phase.test?.margin,
        finalTargets: phase.finalTargets,
        battleId: params.battleId,
        actionModifiers: input.actionModifiers,
        rng: input.rng,
        saveRolls: params.saveRolls ?? [],
        attackRolls: params.attackRolls ?? [],
        diceRolls: allRolls,
        diceCount:
            (params.dice?.count ?? 0) + phase.extraRolls.length + exploded.length,
        diceSides: sides,
        attacks: [],
        saves: [],
        damageSteps: {},
        outcomes: new Map(),
        summons: [],
        transforms: [],
        dealt: 0,
    };
}
