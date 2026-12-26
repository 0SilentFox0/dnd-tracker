import type { z } from 'zod';

import type { bonusActionSchema } from '@/lib/schemas/battle/battles';
import { loadSummonPool } from '@/lib/server/battles/summon-pool';
import { runAbilityUse } from '@/lib/utils/battle/pipeline/ability-use';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { SummonDeps } from '@/lib/utils/battle/summon/ability-summons';
import { runOnUnseenTargets } from '@/lib/utils/battle/validation/unseen-targets';

export type AbilityUseSlot = 'action' | 'bonusAction';

export type AbilityUseBody = z.infer<typeof bonusActionSchema>;

const defaultDeps: SummonDeps = { loadPool: loadSummonPool };

export function createAbilityUseMutation<TBody extends AbilityUseBody>(
    slot: AbilityUseSlot,
    deps: SummonDeps = defaultDeps
) {
    return (
        ctx: BattleMutationContext,
        data: TBody
    ): Promise<MutationResult> => {
        const single =
            slot === 'bonusAction' && data.targetParticipantId
                ? [data.targetParticipantId]
                : [];

        const request = {
            participantId: data.participantId,
            abilityKey: data.abilityKey,
            targetIds: data.targetParticipantIds ?? single,
            targetCell: data.targetCell,
        };

        return runOnUnseenTargets(ctx, data.participantId, request, (body) =>
            runAbilityUse(ctx, body, slot, deps)
        );
    };
}
