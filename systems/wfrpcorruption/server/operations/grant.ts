import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { grantCorruption } from '@/systems/wfrp/server/corruption-handler';
import { corruptionGrantSchema } from '@/systems/wfrp/server/corruption-schemas';

export const corruptionGrantOperation = defineCharacterOperation({
    name: 'corruption.grant',
    action: 'grant corruption',
    schema: corruptionGrantSchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx, true)
        ),
    run: grantCorruption,
});
