import { DOWNTIME_READER, downtimeStats } from '../downtime/characteristics';
import { describeDowntimeLog } from '../downtime/log';
import { TRAINING_DISCOUNT } from '../downtime/training';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const DOWNTIME_GROUP: Addon<RuleSystemDefinition> = {
    id: 'downtime',
    build: () => ({
        ext: {
            wfrp: {
                characteristicReaders: [DOWNTIME_READER],
                participantStats: [downtimeStats],
                purchaseDiscount: TRAINING_DISCOUNT,
            },
        },
        characterLog: { describe: [describeDowntimeLog] },
        downtime: true,
    }),
};
