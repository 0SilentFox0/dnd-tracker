import { type BookSection, sectionOf } from './types';

import { describeMechanic } from '@/lib/server/campaigns/rule-text';

export const mechanicsSection: BookSection = ({ t, rules, secretive }) =>
    sectionOf(t, 'mechanics', [
        ...rules.customMechanics.list
            .filter((m) => m.enabled)
            .map((m) => describeMechanic(t, m, rules)),
        ...secretive.map((title) => ({
            title,
            lines: [t('ruleBook.secret')],
        })),
    ]);
