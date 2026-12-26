import {
    asSystemOperation,
    withCharacterId,
} from '@/lib/server/systems/kit';
import type { SystemOperation, SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import { downtimePeriodOperation } from '@/systems/wfrpdowntime/server/operations/period';
import { downtimePeriodUndoOperation } from '@/systems/wfrpdowntime/server/operations/period-undo';
import { downtimeSetOperation } from '@/systems/wfrpdowntime/server/operations/set';
import {
    downtimePeriodSchema,
    downtimePeriodUndoSchema,
    downtimeSetSchema,
} from '@/systems/wfrpdowntime/server/schemas';
import { AILMENT_SETTLER } from '@/systems/wfrpdowntime/server/settle-ailments';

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

export const WFRPDOWNTIME_MODULE_SERVER = defineAddon<SystemServer>(() => ({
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
}));
