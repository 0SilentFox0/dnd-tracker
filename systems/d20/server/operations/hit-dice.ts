import { spendHitDieFor } from './handlers/hit-die-handler';

import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { hitDieSchema } from '@/systems/d20/server/operations/schemas';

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
