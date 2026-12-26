import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export { pushSettled } from '@/lib/utils/abilities/engine/core/scales/settled';

/** Fires `checkResolved` for the checks answered during the turn that ends */
export function fireSettledChecks(
    ps: BattleParticipant[],
    ctx: AbilityRunContext
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const waiting = ps.flatMap((p) =>
        (p.battleData.settledChecks ?? []).map((settled) => ({
            actorId: p.basicInfo.id,
            ...settled,
        }))
    );

    const messages: LogLine[] = [];

    if (!waiting.length) return { participants: ps, messages };

    let participants = ps.map((p) => {
        if (!p.battleData.settledChecks) return p;

        const { settledChecks: _fired, ...battleData } = p.battleData;

        return { ...p, battleData };
    });

    for (const { actorId, scale, result } of waiting) {
        const run = emitAndSettle(
            participants,
            { type: 'checkResolved', actorId, scale, result },
            ctx
        );

        if (!run) continue;

        participants = run.participants;
        messages.push(...run.messages);
    }

    return { participants, messages };
}
