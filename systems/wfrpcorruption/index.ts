import {
    CORRUPTION_FOLD,
    CORRUPTION_READER,
    corruptionSheet,
} from './rules/characteristics';
import { describeCorruptionLog } from './rules/log';

import { defineAddon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const WFRPCORRUPTION_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    ext: {
        wfrp: {
            characteristicReaders: [CORRUPTION_READER],
            characteristicFolds: [CORRUPTION_FOLD],
            sheetParts: [corruptionSheet],
            tableSlots: ['mutationPhysical', 'mutationMental'],
            pendingParts: ['corruption'],
        },
    },
    characterLog: { describe: [describeCorruptionLog] },
    corruption: true,
}));
