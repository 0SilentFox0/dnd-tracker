import { replaceParticipant, textRef } from '@/lib/utils/battle/kit';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';
import { editionOf, hasTalent } from '@/systems/wfrp/rules/public';
import { mayFrenzy } from '@/systems/wfrppsychology/rules/frenzy';
import { psychologyState, withPsychologyState } from '@/systems/wfrppsychology/rules/state';

/** Penance Bearer with a Frenzy of their own falls into it at the first wound, no test */
export const wfrpFlagellantFrenzy: DamagedHook = (ctx, result) => {
    const p = result.participant;

    if (
        ctx.amount <= 0 ||
        p.combatStats.currentHp <= 0 ||
        psychologyState(p).frenzy ||
        !hasTalent(p, 'flagellant') ||
        !mayFrenzy(p) ||
        editionOf(ctx.rules).psychologyModel !== 'extended'
    )
        return result;

    const frenzied = withPsychologyState(p, { frenzy: true, fear: undefined });

    return {
        ...result,
        participant: frenzied,
        participants: replaceParticipant(result.participants, frenzied),
        messages: [
            ...result.messages,
            textRef('wfrpPsychology.log.flagellantFrenzy', {
                name: p.basicInfo.name,
            }),
        ],
    };
};
