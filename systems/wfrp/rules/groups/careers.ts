import { CAREER_READER } from '../careers/characteristics';
import { describeCareerLog } from '../careers/log';

import { textRef } from '@/lib/utils/battle/kit';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const CAREERS_GROUP: Addon<RuleSystemDefinition> = {
    id: 'careers',
    build: () => ({
        ext: { wfrp: { characteristicReaders: [CAREER_READER] } },
        characterLog: { describe: [describeCareerLog] },
        identity: { role: textRef('wfrpAdvancement.career.title') },
    }),
};
