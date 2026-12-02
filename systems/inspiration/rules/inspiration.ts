import './ext-codec';
import { textRef } from '@/lib/utils/battle/kit';
import type { InspirationRules } from '@/lib/utils/rules/systems/types';
import { d20State, withD20State } from '@/systems/d20/rules/public';

export const INSPIRATION_RULES: InspirationRules = {
    label: textRef('inspirationLog.rollMode'),
    enabled: (rules) => rules.outOfCombat.inspiration,
    available: (p) => !!d20State(p).inspiration,
    spend: (p) =>
        withD20State(p, { inspiration: undefined, inspirationSpent: true }),
};
