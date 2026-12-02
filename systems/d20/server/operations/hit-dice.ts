import { spendHitDieFor } from './handlers/hit-die-handler';

import { hitDieSchema } from '@/lib/schemas/out-of-combat';
import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';

export const hitDiceOperation = defineCharacterOperation({
    name: 'hit-dice',
    action: 'spend hit die',
    schema: hitDieSchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: spendHitDieFor,
});
