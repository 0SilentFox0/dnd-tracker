import { z } from 'zod';

import { requireCharacterAccess } from '../access';
import {
    characterRoute,
    defineCharacterOperation,
    gateOptions,
} from '../operation-runner';

import { travelDestinationsFor } from '@/lib/server/world/travel-destinations';

export const travelDestinationsOperation = defineCharacterOperation({
    name: 'travel-destinations',
    action: 'list travel destinations',
    schema: z.object({}),
    unlocked: true,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    query: () => ({}),
    run: ({ access, character }) =>
        travelDestinationsFor(character.campaignId, character.id, {
            userId: access.userId,
            isDM: access.isDM,
        }),
});

export const GET = characterRoute(travelDestinationsOperation);
