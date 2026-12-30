import { type BookSection, sectionOf } from './types';

import { scaleCard } from '@/lib/server/campaigns/rule-cards';

export const scalesSection: BookSection = ({ t, rules, viewer }) =>
    sectionOf(
        t,
        'scales',
        rules.scales.list
            .filter((s) => s.enabled && s.visibleTo !== 'dm')
            .map((s) => scaleCard(t, s, rules, viewer))
    );
