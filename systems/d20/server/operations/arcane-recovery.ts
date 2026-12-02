import { arcaneRecoveryFor } from './handlers/arcane-recovery-handler';

import { arcaneRecoverySchema } from '@/lib/schemas/out-of-combat';
import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';

export const arcaneRecoveryOperation = defineCharacterOperation({
    name: 'arcane-recovery',
    action: 'arcane recovery',
    schema: arcaneRecoverySchema,
    gate: (ctx) =>
        requireCharacterAccess(
            ctx.campaignId,
            ctx.characterId,
            gateOptions(ctx)
        ),
    run: arcaneRecoveryFor,
});
