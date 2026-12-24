import { z } from 'zod';

import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { undoAdvance } from '@/systems/wfrpcareers/server/advance-handler';

export const advanceUndoOperation = defineCharacterOperation({
    name: 'advance-undo',
    action: 'undo advance',
    schema: z.object({}),
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx, true)
        ),
    query: () => ({}),
    run: (gate, _input) => undoAdvance(gate),
});
