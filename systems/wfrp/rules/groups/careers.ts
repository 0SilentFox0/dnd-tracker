import { CAREER_READER } from '../careers/characteristics';

import { textRef } from '@/lib/i18n/text-ref';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const CAREERS_GROUP: Addon<RuleSystemDefinition> = {
    id: 'careers',
    build: () => ({
        ext: { wfrp: { characteristicReaders: [CAREER_READER] } },
        identity: { role: textRef('wfrpAdvancement.career.title') },
    }),
};
