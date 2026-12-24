import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { grantCorruption } from '@/systems/wfrpcorruption/server/handler';
import { corruptionGrantSchema } from '@/systems/wfrpcorruption/server/schemas';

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
