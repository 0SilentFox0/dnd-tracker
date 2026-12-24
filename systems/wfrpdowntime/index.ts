import { DOWNTIME_READER, downtimeStats } from './rules/characteristics';
import { describeDowntimeLog } from './rules/log';
import { TRAINING_DISCOUNT } from './rules/training';

import { defineAddon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const WFRPDOWNTIME_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    ext: {
        wfrp: {
            characteristicReaders: [DOWNTIME_READER],
            participantStats: [downtimeStats],
            purchaseDiscount: TRAINING_DISCOUNT,
            tableSlots: ['downtimeEvent'],
            pendingParts: ['ailments'],
        },
    },
    characterLog: { describe: [describeDowntimeLog] },
    downtime: true,
}));
