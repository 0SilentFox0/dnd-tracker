import { EffectMarker } from '@/lib/constants/battle';
import {
    findParticipant,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    type ActionFlow,
    fire,
    getP,
} from '@/lib/utils/battle/common/action-flow';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { ChosenSpell } from '@/lib/utils/battle/spell/cast/state';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleParticipant } from '@/types/battle';

export interface CastInit {
    flow: ActionFlow;
    rng: ReturnType<typeof rngOf>;
    unhiddenCaster: BattleParticipant;
    readyCaster: BattleParticipant;
    before: BattleParticipant[];
    requested: string[];
    targetsBefore: BattleParticipant[];
    chosenLevel: number;
    baseInfo: {
        spellId: string;
        school: string | null;
        level: number;
        castLevel?: number;
    };
    actionModifiers: ReturnType<typeof fire>['actionModifiers'];
}

export function initCast(
    params: CastSpellParams,
    spell: ChosenSpell
): CastInit {
    const rng = rngOf(params);

    const casterId = params.caster.basicInfo.id;

    const unhidden = removeEffects(params.caster, (e) =>
        e.effects.some((x) => x.type === EffectMarker.HIDDEN)
    );

    const flow: ActionFlow = {
        ps: withSelf(params.allParticipants, unhidden.participant),
        messages: [],
        summons: [],
        ctx: {
            round: params.currentRound,
            rng,
            map: params.map,
            rules: params.rules,
            crit: params.crit,
            aim: params.aim,
        },
    };

    const before = flow.ps;

    const chosenLevel = params.castLevel ?? spell.level;

    const baseInfo = {
        spellId: spell.id,
        school: spell.groupId,
        level: spell.level,
        ...(params.castLevel !== undefined && { castLevel: chosenLevel }),
    };

    const requested = [...new Set(params.targetIds)];

    const { actionModifiers } = fire(flow, {
        type: 'spellCast',
        phase: 'before',
        actorId: casterId,
        targetIds: requested,
        ...baseInfo,
    });

    return {
        flow,
        rng,
        unhiddenCaster: unhidden.participant,
        readyCaster: getP(flow, casterId),
        before,
        requested,
        targetsBefore: requested.flatMap(
            (id) => findParticipant(before, id) ?? []
        ),
        chosenLevel,
        baseInfo,
        actionModifiers,
    };
}
