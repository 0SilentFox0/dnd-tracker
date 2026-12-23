import { INSPIRATION } from './ext-codec';

import { textRef } from '@/lib/utils/battle/kit';
import type { InspirationRules } from '@/lib/utils/rules/systems/types';

export const INSPIRATION_RULES: InspirationRules = {
    label: textRef('inspirationLog.rollMode'),
    enabled: (rules) => rules.outOfCombat.inspiration,
    available: (p) => !!INSPIRATION.of(p)?.available,
    spend: (p) => INSPIRATION.with(p, { spent: true }),
};
