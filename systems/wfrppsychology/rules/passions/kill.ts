import { inPlay, replaceParticipant } from '@/lib/utils/battle/kit';
import type { AfterAttackHook } from '@/lib/utils/rules/systems/types';
import { editionOf, isGroupMember } from '@/systems/wfrp/rules/public';
import { passionsOf } from '@/systems/wfrppsychology/rules/passions/table';
import { psychologyState, withPsychologyState } from '@/systems/wfrppsychology/rules/state';

/** A blow that drops a member of a `slAfterKill` Hatred group marks it on the attacker; a mark whose Hatred is gone is dropped (p227) */
export const wfrpHatredKill: AfterAttackHook = (ctx) => {
    if (editionOf(ctx.rules).psychologyModel !== 'extended') return null;

    const attacker = ctx.participants.find(
        (p) => p.basicInfo.id === ctx.attackerId
    );

    const defender = ctx.participants.find(
        (p) => p.basicInfo.id === ctx.defenderId
    );

    if (!attacker || !defender) return null;

    const groups = passionsOf(attacker, ctx.participants).flatMap((x) =>
        x.passion === 'hatred' && x.slAfterKill && x.group ? [x.group] : []
    );

    const marked = psychologyState(attacker).hatredKill;

    const slain =
        !!ctx.defenderBefore &&
        inPlay(ctx.defenderBefore) &&
        !inPlay(defender)
            ? groups.find((g) => isGroupMember(attacker, defender, g))
            : undefined;

    const next = slain ?? (marked && groups.includes(marked) ? marked : undefined);

    if (next === marked) return null;

    return {
        participants: replaceParticipant(
            ctx.participants,
            withPsychologyState(attacker, { hatredKill: next })
        ),
        actions: [],
        sceneState: ctx.sceneState,
    };
};
