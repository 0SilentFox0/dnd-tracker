import { resolveEffects } from '@/lib/utils/battle/spell/cast/resolve-effects';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { beginSustain } from '@/lib/utils/battle/spell/cast/steps/begin-sustain';
import { applyCastAttribute } from '@/lib/utils/battle/spell/cast/steps/cast-test';
import { finishSpellAction } from '@/lib/utils/battle/spell/cast/steps/finish';
import { fizzleCast } from '@/lib/utils/battle/spell/cast/steps/fizzle';
import type { CastInit } from '@/lib/utils/battle/spell/cast/steps/init-cast';
import { interruptedTargets } from '@/lib/utils/battle/spell/cast/steps/interrupt';
import {
    layerRoll,
    runLayerFail,
} from '@/lib/utils/battle/spell/cast/steps/layer-roll';
import {
    type CastCost,
    payCastCost,
} from '@/lib/utils/battle/spell/cast/steps/pay-cost';
import type { CastTestPhase } from '@/lib/utils/battle/spell/cast/steps/prepare-cast-test';
import { spellGesturesFail } from '@/lib/utils/battle/spell/cast/steps/spell-failure';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { canHalve, type CastShare } from '@/lib/utils/battle/spell/pay/share';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import type { BattleParticipant } from '@/types/battle';

export interface CompleteCastInput {
    state: SpellCastState;
    params: CastSpellParams;
    source: CastSpellParams['spell'];
    init: CastInit;
    phase: CastTestPhase;
    cost: CastCost;
    cast: (params: CastSpellParams) => CastSpellResult;
}

/** A failed test of the base costs what the campaign says, only where the price follows the weight */
function testFailShare(
    caster: BattleParticipant,
    slotKey: string | undefined
): CastShare {
    const share = layerOf(caster)?.testFail ?? 'full';

    return share === 'half' && !canHalve(caster, slotKey) ? 'full' : share;
}

export function completeCast({
    state,
    params,
    source,
    init,
    phase,
    cost,
    cast,
}: CompleteCastInput): CastSpellResult {
    const { flow, readyCaster, before, targetsBefore } = init;

    const { settle } = phase;

    if (phase.test)
        flow.messages.push(...phase.test.lines, ...phase.extensionMessages);

    const finish = {
        before,
        targetsBefore,
        allParticipants: params.allParticipants,
        battleId: params.battleId,
        round: params.currentRound,
        sourceEffects: source.definition.effects,
    };

    if (settle && (!settle.cast.success || params.cancelledBy !== undefined))
        return fizzleCast(state, {
            cost: settle.cast.success
                ? cost
                : { ...cost, share: testFailShare(readyCaster, cost.slotKey) },
            settle,
            finish,
            ...(settle.cast.success && { cancelledBy: params.cancelledBy }),
        });

    const roll = layerRoll(state, params);

    if (roll) flow.messages.push(...roll.lines);

    const onFail = roll?.onFail;

    if (onFail)
        return fizzleCast(state, {
            cost: { ...cost, share: onFail.cost },
            settle,
            finish,
            consequences: () => runLayerFail(state, onFail.effects),
        });

    if (spellGesturesFail(state, params))
        return fizzleCast(state, { cost, settle, finish });

    const { castId, tag } = beginSustain({
        params,
        flow,
        spell: phase.spell,
        source,
        casterId: readyCaster.basicInfo.id,
    });

    flow.ctx = { ...flow.ctx, ownCasts: [castId] };

    resolveEffects({
        state,
        params,
        source,
        before,
        readyCaster,
        castId,
        tag,
        cast,
    });

    if (settle) applyCastAttribute(state, settle);

    payCastCost(state, cost, settle);

    const result = finishSpellAction(state, {
        ...finish,
        ...(phase.test && { details: phase.test.details }),
    });

    const interruptedIds = interruptedTargets(state, source.definition.effects);

    return {
        ...result,
        castId,
        ...(state.castMargin !== undefined && { castSl: state.castMargin }),
        ...(tag && { concentration: tag }),
        ...(interruptedIds.length > 0 && { interruptedIds }),
    };
}
