import { expandChosen } from '@/lib/utils/battle/spell/cast/effect-queries';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import { buildCastState } from '@/lib/utils/battle/spell/cast/steps/build-state';
import { completeCast } from '@/lib/utils/battle/spell/cast/steps/complete-cast';
import { initCast } from '@/lib/utils/battle/spell/cast/steps/init-cast';
import {
    castCostOf,
    refuseIfUnpayable,
} from '@/lib/utils/battle/spell/cast/steps/pay-cost';
import { prepareCastTest } from '@/lib/utils/battle/spell/cast/steps/prepare-cast-test';
import {
    refuseManual,
    refuseRollMissing,
    refuseSystemMismatch,
} from '@/lib/utils/battle/spell/cast/steps/refusals';
import { testedResolutionOk } from '@/lib/utils/battle/spell/cast/steps/tested-resolution';
import { castUtility } from '@/lib/utils/battle/spell/cast/steps/utility';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { layerRollMissing } from '@/lib/utils/battle/spell/pay/roll';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';

export { effectRounds } from '@/lib/utils/battle/spell/cast/steps/begin-sustain';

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

    const cost = castCostOf(params);

    const refuse = (asked: ChosenSpell) =>
        refuseIfUnpayable({
            params,
            cost,
            caster: readyCaster,
            spell: asked,
            targetsBefore,
            flow,
        });

    // a price by weight is known before the test, so a refusal keeps the dice and the channelled SL
    const early = layerOf(readyCaster)?.weight ? refuse(spell) : undefined;

    if (early) return early;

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

    const unpayable = refuse(phase.spell);

    if (unpayable) return unpayable;

    if (layerRollMissing(params, readyCaster, phase.castLevel))
        return refuseRollMissing(params, phase.spell, readyCaster);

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
