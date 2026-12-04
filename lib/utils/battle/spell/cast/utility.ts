import { MAX_DURATION_ROUNDS, ROUNDS_PER_MINUTE } from '@/lib/constants/duration';
import { DURATION_UNIT_MINUTES } from '@/lib/constants/game-clock';
import { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import {
    battleMapEffectsOf,
    sheetEffectOf,
} from '@/lib/utils/spells/model/execution';

/** Utility spells pay the cost and pass the cast test like any cast, but have no targeting or effects; concentration is kept only for map effects that carry it (weather stays without a carrier). */
export function castUtility(
    params: CastSpellParams,
    spell: ChosenSpell,
    run: (params: CastSpellParams, spell: ChosenSpell) => CastSpellResult
): CastSpellResult {
    const { definition } = spell;

    const keepsConcentration = battleMapEffectsOf(
        params.spell.definition,
        params.optionIndex
    ).some((e) => e.kind !== 'setWeather');

    const stripped: ChosenSpell = {
        ...spell,
        definition: {
            ...definition,
            targeting: { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: [],
            concentration: keepsConcentration
                ? definition.concentration
                : undefined,
        },
    };

    const result = run(
        { ...params, spell: stripped, targetIds: [], aim: undefined },
        stripped
    );

    const sheet = sheetEffectOf(params.spell.definition);

    if (!sheet || !result.success || result.fizzled) return result;

    const { amount, unit } = sheet.duration;

    const withTimer = upsertTimedEffect(
        result.casterUpdated,
        {
            timedKey: `sheet:${spell.id}`,
            name: spell.name,
            type: 'buff',
            rounds: Math.min(
                amount * DURATION_UNIT_MINUTES[unit] * ROUNDS_PER_MINUTE,
                MAX_DURATION_ROUNDS
            ),
            stackable: false,
            ...(sheet.modifiers && { abilityEffects: sheet.modifiers }),
            source: {
                participantId: params.caster.basicInfo.id,
                name: params.caster.basicInfo.name,
                abilityName: spell.name,
            },
        },
        params.currentRound
    );

    return {
        ...result,
        casterUpdated: withTimer,
        allParticipantsUpdated: result.allParticipantsUpdated.map((p) =>
            p.basicInfo.id === withTimer.basicInfo.id ? withTimer : p
        ),
    };
}
