import { z } from 'zod';

import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { settlePending } from '@/systems/wfrp/server/pending-handler';

export const pendingSettleOperation = defineCharacterOperation({
    name: 'pending.settle',
    action: 'settle pending corruption and ailments',
    schema: z.object({}).strict(),
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: settlePending,
});
