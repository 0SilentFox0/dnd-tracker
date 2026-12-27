import { type BookSection, sectionOf } from './types';

import { describeCondition } from '@/lib/server/campaigns/rule-text';
import { customConditionsOf } from '@/lib/utils/rules/custom-conditions';

export const conditionsSection: BookSection = ({ t, rules }) =>
    sectionOf(
        t,
        'conditions',
        customConditionsOf(rules).map((c) =>
            describeCondition(t, c, rules)
        )
    );
