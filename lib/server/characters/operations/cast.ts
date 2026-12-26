import { NextResponse } from 'next/server';

import { requireCharacterAccess } from '../access';
import {
    characterRoute,
    defineCharacterOperation,
    gateOptions,
} from '../operation-runner';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { utilityCastSchema } from '@/lib/schemas/characters/out-of-combat';
import { castUtilityFor } from '@/lib/server/characters/core/utility-cast/handler';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const castOperation = defineCharacterOperation({
    name: 'cast',
    action: 'cast a utility spell',
    schema: utilityCastSchema,
    gate: async (ctx) => {
        const gate = await requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        );

        if (gate instanceof NextResponse) return gate;

        // a draft the DM has not approved acts on nobody
        if (
            !gate.access.isDM &&
            gate.character.status === CharacterStatus.PENDING
        )
            return errorResponse(API_ERRORS.FORBIDDEN, 403);

        return gate;
    },
    run: castUtilityFor,
});

export const POST = characterRoute(castOperation);
