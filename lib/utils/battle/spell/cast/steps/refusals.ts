import { mergeParticipants } from '@/lib/utils/abilities/engine/core/participants';
import { actionReason } from '@/lib/utils/battle/actions/reasons';
import {
    actionOf,
    type ChosenSpell,
} from '@/lib/utils/battle/spell/cast/state';
import type {
    CastSpellParams,
    CastSpellResult,
} from '@/lib/utils/battle/types/spell-process';
import type { BattleParticipant } from '@/types/battle';

export function refuseManual(
    params: CastSpellParams,
    spell: ChosenSpell
): CastSpellResult {
    const message = actionReason('manualSpell');

    return {
        success: false,
        casterUpdated: params.caster,
        allParticipantsUpdated: params.allParticipants,
        battleAction: actionOf(
            params.caster,
            spell,
            [],
            params.battleId,
            params.currentRound,
            message
        ),
        summons: [],
        messages: [message],
    };
}

export interface MismatchInput {
    params: CastSpellParams;
    spell: ChosenSpell;
    caster: BattleParticipant;
    participants: BattleParticipant[];
    targetsBefore: BattleParticipant[];
}

export function refuseSystemMismatch({
    params,
    spell,
    caster,
    participants,
    targetsBefore,
}: MismatchInput): CastSpellResult {
    return {
        success: false,
        reason: 'systemMismatch',
        casterUpdated: caster,
        allParticipantsUpdated: mergeParticipants(
            params.allParticipants,
            participants
        ),
        battleAction: actionOf(
            caster,
            spell,
            targetsBefore,
            params.battleId,
            params.currentRound,
            ''
        ),
        summons: [],
        messages: [],
    };
}

export function refuseRollMissing(
    params: CastSpellParams,
    spell: ChosenSpell,
    caster: BattleParticipant
): CastSpellResult {
    return {
        success: false,
        reason: 'rollRequired',
        casterUpdated: caster,
        allParticipantsUpdated: params.allParticipants,
        battleAction: actionOf(
            caster,
            spell,
            [],
            params.battleId,
            params.currentRound,
            ''
        ),
        summons: [],
        messages: [],
    };
}
