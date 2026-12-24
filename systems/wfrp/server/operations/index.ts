import { pendingSettleOperation } from './pending';

import { asSystemOperation, characterIdSchema } from '@/lib/server/systems/kit';
import type { SystemOperation } from '@/lib/server/systems/types';

export const WFRP_OPERATIONS: Record<string, SystemOperation> = {
    'pending.settle': {
        operation: asSystemOperation(pendingSettleOperation),
        input: characterIdSchema,
    },
};
