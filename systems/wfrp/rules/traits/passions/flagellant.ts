import { replaceParticipant, textRef } from '@/lib/utils/battle/kit';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { mayFrenzy } from '@/systems/wfrp/rules/traits/frenzy';
import { hasTalent } from '@/systems/wfrp/rules/traits/talents';

/** Penance Bearer with a Frenzy of their own falls into it at the first wound, no test */
export const wfrpFlagellantFrenzy: DamagedHook = (ctx, result) => {
    const p = result.participant;

    if (
        ctx.amount <= 0 ||
        p.combatStats.currentHp <= 0 ||
        wfrpState(p).frenzy ||
        !hasTalent(p, 'flagellant') ||
        !mayFrenzy(p) ||
        editionOf(ctx.rules).psychologyModel !== 'extended'
    )
        return result;

    const frenzied = withWfrpState(p, { frenzy: true, fear: undefined });

    return {
        ...result,
        participant: frenzied,
        participants: replaceParticipant(result.participants, frenzied),
        messages: [
            ...result.messages,
            textRef('battleWfrp.log.flagellantFrenzy', {
                name: p.basicInfo.name,
            }),
        ],
    };
};
