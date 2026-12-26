import { arcaneRecoveryFor } from './handlers/arcane-recovery-handler';

import {
    defineCharacterOperation,
    gateOptions,
    requireCharacterAccess,
} from '@/lib/server/systems/kit';
import { arcaneRecoverySchema } from '@/systems/d20/server/operations/schemas';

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
