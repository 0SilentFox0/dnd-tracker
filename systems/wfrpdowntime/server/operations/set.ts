import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { setDowntime } from '@/systems/wfrp/server/downtime';
import { downtimeSetSchema } from '@/systems/wfrp/server/downtime-schemas';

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
