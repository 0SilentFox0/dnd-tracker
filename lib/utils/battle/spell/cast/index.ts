import { buildCastState } from '@/lib/utils/battle/spell/cast/build-state';
import { completeCast } from '@/lib/utils/battle/spell/cast/complete-cast';
import { expandChosen } from '@/lib/utils/battle/spell/cast/effect-queries';
import { initCast } from '@/lib/utils/battle/spell/cast/init-cast';
import {
    castCostOf,
    refuseIfUnpayable,
} from '@/lib/utils/battle/spell/cast/pay-cost';
import { prepareCastTest } from '@/lib/utils/battle/spell/cast/prepare-cast-test';
import {
    refuseManual,
    refuseSystemMismatch,
} from '@/lib/utils/battle/spell/cast/refusals';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import { testedResolutionOk } from '@/lib/utils/battle/spell/cast/tested-resolution';
import { castUtility } from '@/lib/utils/battle/spell/cast/utility';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';

export { effectRounds } from '@/lib/utils/battle/spell/cast/begin-sustain';

export function castSpell(params: CastSpellParams): CastSpellResult {
    const { spell: source } = params;

    const spell: ChosenSpell = {
        ...source,
        definition: {
            ...source.definition,
            targeting: resolveTargeting(
                source.definition.targeting,
                params.caster
            ),
            effects: expandChosen(
                source.definition.effects,
                params.optionIndex
            ),
        },
    };

    if (spell.definition.executionMode === 'manual')
        return refuseManual(params, spell);

    return isUtilitySpell(spell.definition)
        ? castUtility(params, spell, runCast)
        : runCast(params, spell);
}

function runCast(params: CastSpellParams, spell: ChosenSpell): CastSpellResult {
    const { spell: source } = params;

    const init = initCast(params, spell);

    const { flow, readyCaster, targetsBefore } = init;

    const magic = ruleSystemOf(params.rules).magic.tested;

    const testRoll =
        magic && !params.isDMCast && !params.isLegendaryCast && !params.grant
            ? magic
            : undefined;

    if (
        testRoll &&
        (!spell.definition.casting?.magic ||
            !testedResolutionOk(testRoll, spell.definition.resolution.kind))
    )
        return refuseSystemMismatch({
            params,
            spell,
            caster: readyCaster,
            participants: flow.ps,
            targetsBefore,
        });

    const phase = prepareCastTest({
        params,
        source,
        spell,
        targetIds: init.requested,
        flow,
        readyCaster,
        rng: init.rng,
        chosenLevel: init.chosenLevel,
        testRoll,
    });

    const cost = castCostOf(params);

    const unpayable = refuseIfUnpayable({
        params,
        cost,
        caster: readyCaster,
        spell: phase.spell,
        targetsBefore,
        flow,
    });

    if (unpayable) return unpayable;

    const state = buildCastState({ ...init, params, phase, cost });

    return completeCast({
        state,
        params,
        source,
        init,
        phase,
        cost,
        cast: castSpell,
    });
}
