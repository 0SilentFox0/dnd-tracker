import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import type { CastTestPhase } from '@/lib/utils/battle/spell/cast/prepare-cast-test';
import {
    abilityOf,
    type SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { computeSpellPower } from '@/lib/utils/battle/spell/power';
import { spellSaveDc } from '@/lib/utils/battle/spell/save-dc';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { Rng } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export interface BuildCastStateInput {
    params: CastSpellParams;
    source: CastSpellParams['spell'];
    phase: CastTestPhase;
    flow: ActionFlow;
    unhiddenCaster: BattleParticipant;
    readyCaster: BattleParticipant;
    baseInfo: SpellCastState['info'];
    chosenLevel: number;
    actionModifiers: SpellCastState['actionModifiers'];
    rng: Rng;
}

export function buildCastState(input: BuildCastStateInput): SpellCastState {
    const { params, source, phase, flow, readyCaster, chosenLevel } = input;

    const { spell, targetIds, castLevel, overcastDamage } = phase;

    const def = spell.definition;

    const allRolls = [...params.diceRolls, ...phase.extraRolls];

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
        power: computeSpellPower({
            caster: readyCaster,
            rules: params.rules,
            groupId: spell.groupId,
            rolls: allRolls,
            participants: flow.ps,
            extra: input.actionModifiers[readyCaster.basicInfo.id],
            addAbilityMod: def.addAbilityMod,
            damageBonus: (def.damageBonus ?? 0) + overcastDamage || undefined,
            spell: source,
            overcastDamage,
            rng: input.rng,
        }),
        saveDc:
            params.grant?.dc ??
            spellSaveDc(params.rules, readyCaster, params.grant?.dcAbility),
        attackBonus: params.grant?.attackBonus,
        overcastDamage,
        castDetails: phase.test?.details,
        finalTargets: phase.finalTargets,
        battleId: params.battleId,
        actionModifiers: input.actionModifiers,
        rng: input.rng,
        saveRolls: params.saveRolls ?? [],
        attackRolls: params.attackRolls ?? [],
        diceRolls: allRolls,
        diceCount: (params.dice?.count ?? 0) + phase.extraRolls.length,
        diceSides: params.dice?.sides ?? 0,
        attacks: [],
        saves: [],
        damageSteps: {},
        outcomes: new Map(),
        summons: [],
        transforms: [],
        dealt: 0,
    };
}
