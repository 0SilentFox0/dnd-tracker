import { CAREER_READER } from './rules/characteristics';
import { describeCareerLog } from './rules/log';

import { textRef } from '@/lib/utils/battle/kit';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const WFRPCAREERS_MODULE = defineAddon<RuleSystemDefinition>(() => ({
    ext: { wfrp: { characteristicReaders: [CAREER_READER] } },
    characterLog: { describe: [describeCareerLog] },
    identity: { role: textRef('wfrpAdvancement.career.title') },
}));
