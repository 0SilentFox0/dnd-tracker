import { z } from 'zod';

import {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { soulLostGuard } from '@/systems/wfrpcorruption/server/join-guard';
import { corruptionGrantOperation } from '@/systems/wfrpcorruption/server/operations/grant';
import { corruptionUndoOperation } from '@/systems/wfrpcorruption/server/operations/undo';
import {
    corruptionExposureGrantSchema,
    corruptionManualGrantSchema,
    corruptionUndoSchema,
} from '@/systems/wfrpcorruption/server/schemas';
import { CORRUPTION_SETTLER } from '@/systems/wfrpcorruption/server/settle-corruption';

const operations: Record<string, SystemOperation> = {
    'corruption.grant': {
        operation: asSystemOperation(corruptionGrantOperation),
        input: z.union([
            withCharacterId(corruptionManualGrantSchema),
            withCharacterId(corruptionExposureGrantSchema),
        ]),
    },
    'corruption.undo': {
        operation: asSystemOperation(corruptionUndoOperation),
        input: withCharacterId(corruptionUndoSchema),
    },
};

export const WFRPCORRUPTION_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    ext: { wfrp: { pendingSettlers: [CORRUPTION_SETTLER] } },
    participant: { joinGuards: [soulLostGuard] },
    operations,
    routes: {
        character: {
            corruption: { POST: { operation: 'corruption.grant' } },
            'corruption.undo': { POST: { operation: 'corruption.undo' } },
        },
    },
}));
