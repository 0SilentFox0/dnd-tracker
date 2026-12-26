import { DOWNTIME_READER, downtimeStats } from './rules/characteristics';
import { describeDowntimeLog } from './rules/log';
import { TRAINING_DISCOUNT } from './rules/training';

import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

declare module '@/lib/utils/rules/systems/types' {
    interface SystemExtensions {
        downtime?: true;
    }
}

export const WFRPDOWNTIME_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    ext: {
        downtime: true,
        wfrp: {
            characteristicReaders: [DOWNTIME_READER],
            participantStats: [downtimeStats],
            purchaseDiscount: TRAINING_DISCOUNT,
            tableSlots: ['downtimeEvent'],
            pendingParts: ['ailments'],
        },
    },
    characterLog: { describe: [describeDowntimeLog] },
}));
