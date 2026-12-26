import {
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type {
    AbilityRunContext,
    AbilityRunResult,
} from '@/lib/utils/abilities/engine/core/types';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

export {
    damageTakenEvent,
    healedEvent,
    hpPool,
    movedEvent,
    saveResolvedEvent,
} from '@/lib/utils/abilities/engine/core/run/event-builders';

/** Runs abilities for the event only at depth 0; the nested run gets depth + 1 and returns its unsettled `downed`. */
export function emitAtDepth0(
    ps: BattleParticipant[],
    event: AbilityEvent | null,
    ctx: AbilityRunContext
): AbilityRunResult | null {
    if (!event || (ctx.depth ?? 0) > 0) return null;

    return runAbilities(ps, event, { ...ctx, depth: 1 });
}

/** `emitAtDepth0` plus settling the kills of the nested run right away. */
export function emitAndSettle(
    ps: BattleParticipant[],
    event: AbilityEvent | null,
    ctx: AbilityRunContext
): Pick<AbilityRunResult, 'participants' | 'messages' | 'summons'> | null {
    const r = emitAtDepth0(ps, event, ctx);

    if (!r) return null;

    let participants = r.participants;

    const messages = [...r.messages];

    const summons = [...r.summons];

    for (const d of r.downed ?? []) {
        const s = resolveDowned(participants, d, ctx);

        participants = s.participants;
        messages.push(...s.messages);
        summons.push(...s.summons);
    }

    return { participants, messages, summons };
}
