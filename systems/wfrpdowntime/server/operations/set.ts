import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { setDowntime } from '@/systems/wfrpdowntime/server/handler';
import { downtimeSetSchema } from '@/systems/wfrpdowntime/server/schemas';

export const downtimeSetOperation = defineCharacterOperation({
    name: 'downtime.set',
    action: 'set downtime',
    schema: downtimeSetSchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: setDowntime,
});
