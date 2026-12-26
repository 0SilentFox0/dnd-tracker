import {
    CORRUPTION_FOLD,
    CORRUPTION_READER,
    corruptionSheet,
} from './rules/characteristics';
import { describeCorruptionLog } from './rules/log';

import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

declare module '@/lib/utils/rules/systems/types' {
    interface SystemExtensions {
        corruption?: true;
    }
}

export const WFRPCORRUPTION_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    ext: {
        corruption: true,
        wfrp: {
            characteristicReaders: [CORRUPTION_READER],
            characteristicFolds: [CORRUPTION_FOLD],
            sheetParts: [corruptionSheet],
            tableSlots: ['mutationPhysical', 'mutationMental'],
            pendingParts: ['corruption'],
        },
    },
    characterLog: { describe: [describeCorruptionLog] },
}));
