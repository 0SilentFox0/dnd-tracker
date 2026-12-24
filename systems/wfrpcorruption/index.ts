import {
    CORRUPTION_FOLD,
    CORRUPTION_READER,
    corruptionSheet,
} from '../corruption/characteristics';
import { describeCorruptionLog } from '../corruption/log';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const CORRUPTION_GROUP: Addon<RuleSystemDefinition> = {
    id: 'corruption',
    build: () => ({
        ext: {
            wfrp: {
                characteristicReaders: [CORRUPTION_READER],
                characteristicFolds: [CORRUPTION_FOLD],
                sheetParts: [corruptionSheet],
            },
        },
        characterLog: { describe: [describeCorruptionLog] },
        corruption: true,
    }),
};
