import { type BookSection, sectionOf } from './types';

import { mechanicCard, secretCard } from '@/lib/server/campaigns/rule-cards';

export const mechanicsSection: BookSection = ({ t, rules, secretive }) =>
    sectionOf(t, 'mechanics', [
        ...rules.customMechanics.list
            .filter((m) => m.enabled)
            .map((m) => mechanicCard(t, m, rules)),
        ...secretive.map((title) => secretCard(t, title)),
    ]);
