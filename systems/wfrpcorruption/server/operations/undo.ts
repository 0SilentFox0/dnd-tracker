import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { undoCorruption } from '@/systems/wfrpcorruption/server/handler';
import { corruptionUndoSchema } from '@/systems/wfrpcorruption/server/schemas';

export const corruptionUndoOperation = defineCharacterOperation({
    name: 'corruption.undo',
    action: 'undo corruption',
    schema: corruptionUndoSchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx, true)
        ),
    run: undoCorruption,
});
