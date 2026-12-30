import { textRef } from '@/lib/i18n/translate/text-ref';
import { mergeParticipants } from '@/lib/utils/abilities/engine/core/participants';
import { type ActionFlow } from '@/lib/utils/battle/common/action-flow';
import {
    actionOf,
    type ChosenSpell,
    type SpellCastState,
} from '@/lib/utils/battle/spell/cast/state';
import { settleCastTest } from '@/lib/utils/battle/spell/cast/steps/cast-test';
import { spendCastCost } from '@/lib/utils/battle/spell/cast/steps/finish';
import type { CastSettle } from '@/lib/utils/battle/spell/cast/steps/prepare-cast-test';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import type { BattleParticipant } from '@/types/battle';

export type CastCost = Parameters<typeof spendCastCost>[1];

export function castCostOf(params: CastSpellParams): CastCost {
    const isDMCast = params.isDMCast ?? false;

    return {
        resource:
            !isDMCast && !params.isLegendaryCast && !params.grant
                ? castResourceOf(params.rules, params.caster, params.spell)
                : undefined,
        slotKey: params.slotKey,
        isDMCast,
        isLegendaryCast: params.isLegendaryCast,
        grant: params.grant,
    };
}

export interface NoSlotsInput {
    params: CastSpellParams;
    cost: CastCost;
    caster: BattleParticipant;
    spell: ChosenSpell;
    targetsBefore: BattleParticipant[];
    flow: ActionFlow;
}

/** Failure result when the system's resource cannot cover the cast, otherwise undefined */
export function refuseIfUnpayable(
    input: NoSlotsInput
): CastSpellResult | undefined {
    const { params, cost, caster, spell } = input;

    const gate = cost.resource?.canCast(
        caster,
        castChoice(params.rules, spell, params.slotKey)
    );

    if (!gate || gate.ok) return undefined;

    return {
        success: false,
        refusal: gate,
        casterUpdated: caster,
        allParticipantsUpdated: mergeParticipants(
            params.allParticipants,
            input.flow.ps
        ),
        battleAction: actionOf(
            caster,
            spell,
            input.targetsBefore,
            params.battleId,
            params.currentRound,
            textRef('battleActions.spell.noSlots', {
                name: caster.basicInfo.name,
                spell: spell.name,
            })
        ),
        summons: [],
        messages: [],
    };
}

export function payCastCost(
    state: SpellCastState,
    cost: CastCost,
    settle?: CastSettle
): void {
    spendCastCost(state, cost);

    if (settle) settleCastTest(state, settle);
}
