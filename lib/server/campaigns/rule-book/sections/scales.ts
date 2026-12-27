import { type BookSection, sectionOf } from './types';

import { describeScale } from '@/lib/server/campaigns/rule-text';

export const scalesSection: BookSection = ({ t, rules }) =>
    sectionOf(
        t,
        'scales',
        rules.scales.list
            .filter((s) => s.enabled && s.visibleTo !== 'dm')
            .map((s) => describeScale(t, s, rules))
    );
