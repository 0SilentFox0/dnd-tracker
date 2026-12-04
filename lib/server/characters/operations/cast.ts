import { requireCharacterAccess } from '../access';
import {
    characterRoute,
    defineCharacterOperation,
    gateOptions,
} from '../operation-runner';

import '@/lib/server/systems/registry';
import { utilityCastSchema } from '@/lib/schemas/out-of-combat';
import { castUtilityFor } from '@/lib/server/characters/core/utility-cast-handler';

export const castOperation = defineCharacterOperation({
    name: 'cast',
    action: 'cast a utility spell',
    schema: utilityCastSchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: castUtilityFor,
});

export const POST = characterRoute(castOperation);
