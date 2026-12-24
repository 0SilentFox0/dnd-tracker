import { z } from 'zod';

import {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import {
    corruptionExposureGrantSchema,
    corruptionManualGrantSchema,
    corruptionUndoSchema,
} from '@/systems/wfrp/server/corruption-schemas';
import { CORRUPTION_SETTLER } from '@/systems/wfrp/server/corruption-settle';
import { soulLostGuard } from '@/systems/wfrp/server/join-guard';
import { corruptionGrantOperation } from '@/systems/wfrp/server/operations/corruption';
import { corruptionUndoOperation } from '@/systems/wfrp/server/operations/corruption-undo';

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

export const CORRUPTION_SERVER: Addon<SystemServer> = {
    id: 'corruption',
    build: () => ({
        ext: { wfrp: { pendingSettlers: [CORRUPTION_SETTLER] } },
        participant: { joinGuards: [soulLostGuard] },
        operations,
        routes: {
            character: {
                corruption: { POST: { operation: 'corruption.grant' } },
                'corruption.undo': { POST: { operation: 'corruption.undo' } },
            },
        },
    }),
};
