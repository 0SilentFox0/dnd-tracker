import { z } from 'zod';

import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { revealReserve } from '@/lib/utils/battle/participant/presence/reveal';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { rngOf } from '@/lib/utils/common/rng';

export const revealParticipantSchema = z.object({
    participantIds: z.array(z.string()).min(1).max(LIST_LIMITS.targets),
});

export type RevealParticipantBody = z.infer<typeof revealParticipantSchema>;

export function revealParticipantMutation(
    ctx: BattleMutationContext,
    body: RevealParticipantBody
): MutationResult {
    const { participants, pending, events } = revealReserve(
        {
            participants: ctx.participants,
            pending: ctx.pending,
            turnIndex: ctx.scene.turnIndex,
            round: ctx.scene.round,
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            rng: rngOf(ctx),
        },
        body.participantIds,
        { strict: true }
    );

    return { participants, pending, events };
}
