import { chosenSpellOnly } from '@/lib/utils/battle/spell/cast/effect-queries';
import { applyGrantAbilities } from '@/lib/utils/battle/spell/cast/grants/ability';
import { applyHitRiders } from '@/lib/utils/battle/spell/cast/grants/hit-rider';
import { applyGrantLinkedDots } from '@/lib/utils/battle/spell/cast/grants/linked-dot';
import { applyNaturalWeapons } from '@/lib/utils/battle/spell/cast/grants/natural-weapon';
import { applySuppressConditions } from '@/lib/utils/battle/spell/cast/grants/suppress-conditions';
import {
    applyWeaponOverrides,
    isWeaponOverride,
} from '@/lib/utils/battle/spell/cast/grants/weapon-override';
import {
    type SpellCastState,
    spellDiceOf,
} from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';

/** What the spell leaves on its targets: riders, abilities, linked dots, weapons and suppressed conditions. */
export function applyTargetGrants(
    state: SpellCastState,
    params: CastSpellParams,
    cast: { effects: SpellEffect[]; castId: string; upcastSteps: number }
): void {
    const { flow, targetIds } = state;

    const { effects, castId } = cast;

    const casterId = state.caster.basicInfo.id;

    applyHitRiders({
        flow,
        effects,
        casterId,
        targetIds,
        ability: state.ability,
        saveDc: state.saveDc,
        round: params.currentRound,
        upcastSteps: cast.upcastSteps,
    });

    applyGrantAbilities({
        flow,
        effects,
        casterId,
        targetIds,
        outcomes: state.outcomes,
        ability: state.ability,
        castId,
        saveDc: state.saveDc,
        round: params.currentRound,
        optionIndex: params.optionIndex,
        castSl: state.castMargin,
        spellDice: spellDiceOf(state),
    });

    applyGrantLinkedDots(state, effects);

    applyNaturalWeapons({
        flow,
        effects,
        casterId,
        targetIds,
        outcomes: state.outcomes,
        ability: state.ability,
        castId,
        round: params.currentRound,
        optionIndex: params.optionIndex,
    });

    const chosen = chosenSpellOnly(effects, params.optionIndex);

    overrideWeapons(state, params, chosen);

    applySuppressConditions({
        flow,
        effects: chosen,
        targetIds: affectedTargets(state),
        round: params.currentRound,
        spellId: state.spell.id,
    });
}

const affectedTargets = (state: SpellCastState): string[] =>
    state.targetIds.filter((id) => {
        const o = state.outcomes?.get(id);

        return !o || (!o.skip && !o.negateEffects);
    });

function overrideWeapons(
    state: SpellCastState,
    params: CastSpellParams,
    chosen: SpellEffect[]
): void {
    const { flow } = state;

    const overrides = chosen.filter(isWeaponOverride);

    if (overrides.length === 0) return;

    const applied = applyWeaponOverrides({
        participants: flow.ps,
        caster: state.caster,
        targetIds: affectedTargets(state),
        effects: overrides,
        spell: state.spell,
        ability: state.ability,
        castLevel: state.castLevel,
        round: params.currentRound,
        rules: params.rules,
        rng: flow.ctx.rng,
    });

    flow.ps = applied.participants;
    flow.messages.push(...applied.messages);
}
