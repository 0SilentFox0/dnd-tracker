import { z } from 'zod';

import { setInspiration } from './set-inspiration';

import {
    asSystemOperation,
    characterIdSchema,
    defineCharacterOperation,
    gateOptions,
    requireCharacterRow,
} from '@/lib/server/systems/kit';
import type { SystemOperation } from '@/lib/server/systems/types';

export const inspirationSchema = z.object({ value: z.boolean() });

export const inspirationOperation = defineCharacterOperation({
    name: 'inspiration',
    action: 'set inspiration',
    schema: inspirationSchema,
    gate: (ctx) =>
        requireCharacterRow(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx, true)
        ),
    run: (gate, body) => setInspiration(gate, body.value),
});

export const INSPIRATION_OPERATIONS: Record<string, SystemOperation> = {
    inspiration: {
        operation: asSystemOperation(inspirationOperation),
        input: characterIdSchema.extend(inspirationSchema.shape).strict(),
    },
};
