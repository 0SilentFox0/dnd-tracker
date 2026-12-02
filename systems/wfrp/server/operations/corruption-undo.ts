import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { undoCorruption } from '@/systems/wfrp/server/corruption-handler';
import { corruptionUndoSchema } from '@/systems/wfrp/server/corruption-schemas';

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
