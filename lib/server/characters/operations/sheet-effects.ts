import { z } from 'zod';

import { requireCharacterAccess } from '../access';
import {
    characterRoute,
    defineCharacterOperation,
    gateOptions,
} from '../operation-runner';

import { removeSheetEffectFor } from '@/lib/server/characters/core/sheet-effects-handler';
import '@/lib/server/systems/registry';

export const sheetEffectsDeleteOperation = defineCharacterOperation({
    name: 'sheet-effects-delete',
    action: 'remove a sheet effect',
    schema: z.object({ entryId: z.string().min(1) }),
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    query: ({ params }) => ({ entryId: params.entryId }),
    run: removeSheetEffectFor,
});

export const DELETE = characterRoute(sheetEffectsDeleteOperation);
