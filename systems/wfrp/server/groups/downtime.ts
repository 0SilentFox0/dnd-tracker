import {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import { AILMENT_SETTLER } from '@/systems/wfrp/server/downtime/settle-ailments';
import {
    downtimePeriodSchema,
    downtimePeriodUndoSchema,
    downtimeSetSchema,
} from '@/systems/wfrp/server/downtime-schemas';
import { downtimeSetOperation } from '@/systems/wfrp/server/operations/downtime';
import { downtimePeriodOperation } from '@/systems/wfrp/server/operations/downtime-period';
import { downtimePeriodUndoOperation } from '@/systems/wfrp/server/operations/downtime-period-undo';

const operations: Record<string, SystemOperation> = {
    'downtime.set': {
        operation: asSystemOperation(downtimeSetOperation),
        input: withCharacterId(downtimeSetSchema),
    },
    'downtime.period': {
        operation: asSystemOperation(downtimePeriodOperation),
        input: downtimePeriodSchema.strict(),
    },
    'downtime.period.undo': {
        operation: asSystemOperation(downtimePeriodUndoOperation),
        input: downtimePeriodUndoSchema.strict(),
    },
};

export const DOWNTIME_SERVER: Addon<SystemServer> = {
    id: 'downtime',
    build: () => ({
        ext: { wfrp: { pendingSettlers: [AILMENT_SETTLER] } },
        operations,
        routes: {
            character: {
                downtime: { PUT: { operation: 'downtime.set' } },
            },
            campaign: {
                'downtime.period': { POST: { operation: 'downtime.period' } },
                'downtime.period-undo': {
                    POST: { operation: 'downtime.period.undo' },
                },
            },
        },
    }),
};
