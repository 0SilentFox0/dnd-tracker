import { type BookSection, sectionOf } from './types';

import { conditionCard } from '@/lib/server/campaigns/rule-cards';
import { customConditionsOf } from '@/lib/utils/rules/custom-conditions';

export const conditionsSection: BookSection = ({ t, rules }) =>
    sectionOf(
        t,
        'conditions',
        customConditionsOf(rules).map((c) => conditionCard(t, c, rules))
    );
