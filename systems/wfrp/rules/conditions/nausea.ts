import { editionOf } from '../edition';
import { wfrpResistTest } from '../percentile/resist-test';
import { wfrpState } from '../state';
import { applyWfrpConditionTo } from './apply';
import { conditionLevel } from './levels';

import {
    dynamicTextRef,
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/battle/kit';
import type {
    TurnHook,
    TurnSubjectCtx,
} from '@/lib/utils/rules/systems/types';

/** Nausea (p182): after a turn spent attacking or running, an Average Endurance test; a failure adds a Stunned */
export const wfrpNauseaTurnEnd: TurnHook<TurnSubjectCtx> = (ctx) => {
    const p = findParticipant(ctx.participants, ctx.id);

    const idle = { participants: ctx.participants, messages: [] };

    if (!p || !isActive(p) || conditionLevel(p, 'nausea') === 0) return idle;

    const { lastHand, moveMode } = wfrpState(p);

    if (lastHand !== 'main' && lastHand !== 'off' && !moveMode) return idle;

    const test = wfrpResistTest({
        target: p,
        caster: p,
        participants: ctx.participants,
        test: 'endurance',
        difficulty: 'average',
        castSl: 0,
        rules: ctx.rules,
        map: ctx.map,
        rng: ctx.rng,
    });

    if (test.passed) return { participants: ctx.participants, messages: test.lines };

    const stunned = applyWfrpConditionTo(p, {
        rng: ctx.rng,
        key: 'stunned',
        levels: 1,
        round: ctx.round,
        sourceName: dynamicTextRef('battleWfrp.conditions.nausea.label'),
        edition: editionOf(ctx.rules),
    });

    return {
        participants: replaceParticipant(ctx.participants, stunned.participant),
        messages: [...test.lines, ...stunned.messages],
    };
};
