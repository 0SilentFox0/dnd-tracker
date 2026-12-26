import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { resolveSpellAttack } from '@/lib/utils/battle/spell/cast/outcome/attack';
import { resolveSaveOutcome } from '@/lib/utils/battle/spell/cast/outcome/save';
import {
    SKIPPED,
    UNAFFECTED,
} from '@/lib/utils/battle/spell/cast/outcome/shared';
import type {
    Outcome,
    SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { participantImmuneToSpell } from '@/lib/utils/battle/spell/spell-immunity';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RaceModifier } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

function raceEffect(
    mods: RaceModifier[],
    target: BattleParticipant
): { immune: boolean; multiplier: number } {
    const raceId = target.abilities.raceId;

    const percent = raceId
        ? mods
              .filter((m) => m.raceId === raceId)
              .reduce((sum, m) => sum + m.percent, 0)
        : 0;

    return {
        immune: percent <= -100,
        multiplier: Math.max(0, (100 + percent) / 100),
    };
}

function resolveSystemTest(
    state: SpellCastState,
    target: BattleParticipant,
    raceMultiplier: number
): Outcome | null {
    const { flow, spell } = state;

    const resolution = spell.definition.resolution;

    if (resolution.kind !== 'systemTest') return null;

    const { test, difficulty, opposed, slPenaltyPer, onPass } = resolution;

    const resist = ruleSystemOf(flow.ctx.rules).magic.tested?.resistTest;

    if (!resist) return null;

    const r = resist({
        target,
        caster: state.caster,
        participants: flow.ps,
        test,
        difficulty,
        opposed,
        slPenaltyPer,
        castSl: state.castMargin ?? 0,
        rules: flow.ctx.rules,
        map: flow.ctx.map,
        rng: state.rng,
        presetRoll: state.saveRolls.find(
            (s) => s.participantId === target.basicInfo.id
        )?.roll,
    });

    flow.messages.push(...r.lines);

    if (r.passed && onPass === 'none') return SKIPPED;

    return {
        skip: false,
        factor: r.passed ? 0.5 : 1,
        raceMultiplier,
        ...(r.passed && { resisted: true as const }),
    };
}

function refuseImmune(
    state: SpellCastState,
    target: BattleParticipant
): Outcome | null {
    const { flow, spell } = state;

    const id = target.basicInfo.id;

    if (
        participantImmuneToSpell(
            target,
            spell.id,
            flow.ps,
            state.actionModifiers[id],
            state.caster.basicInfo.id,
            state.castLevel
        )
    ) {
        flow.messages.push(
            textRef('battleActions.spell.immune', {
                target: target.basicInfo.name,
            })
        );

        return SKIPPED;
    }

    return null;
}

export function resolveOutcome(
    state: SpellCastState,
    id: string,
    withSave: boolean
): Outcome {
    const { flow, spell } = state;

    const def = spell.definition;

    const target = findParticipant(flow.ps, id);

    if (!target) return SKIPPED;

    const immune = refuseImmune(state, target);

    if (immune) return immune;

    const race = raceEffect(def.raceModifiers, target);

    if (race.immune) {
        flow.messages.push(
            textRef('battleActions.spell.raceImmune', {
                target: target.basicInfo.name,
                spell: spell.name,
            })
        );

        return SKIPPED;
    }

    if (withSave && def.resolution.kind === 'save')
        return resolveSaveOutcome(
            { state, target, resolution: def.resolution },
            race.multiplier
        );

    if (withSave) {
        const tested = resolveSystemTest(state, target, race.multiplier);

        if (tested) return tested;
    }

    if (
        withSave &&
        def.resolution.kind === 'attack' &&
        isHostile(flow.ctx.map, state.caster, target)
    )
        return resolveSpellAttack(state, target, race.multiplier);

    return { skip: false, factor: 1, raceMultiplier: race.multiplier };
}

export function outcomeFor(state: SpellCastState, id: string): Outcome {
    const known = state.outcomes.get(id);

    if (known) return known;

    const target = findParticipant(state.flow.ps, id);

    const outcome =
        target && isHostile(state.flow.ctx.map, state.caster, target)
            ? resolveOutcome(state, id, false)
            : UNAFFECTED;

    state.outcomes.set(id, outcome);

    return outcome;
}
