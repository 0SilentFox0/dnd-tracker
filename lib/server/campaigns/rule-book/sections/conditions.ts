import { type BookSection, sectionOf } from './types';

import { describeCondition } from '@/lib/server/campaigns/rule-text';

export const conditionsSection: BookSection = ({ t, rules }) =>
    sectionOf(
        t,
        'conditions',
        (rules.conditions.custom ?? []).map((c) =>
            describeCondition(t, c, rules)
        )
    );
