import type { z } from 'zod';

import { advancementBook } from './book';

import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { itemsFromShape } from '@/lib/utils/systems-kit/rules';
import { DEFAULT_ADVANCEMENT_RULES } from '@/systems/wfrpcareers/rules/advancement/rules';
import { AdvancementRulesSchema } from '@/systems/wfrpcareers/rules/advancement/schema';

declare module '@/lib/utils/rules/section-shapes' {
    interface RulesetExtensions {
        advancement: z.output<typeof AdvancementRulesSchema>;
    }
}

export const WFRPCAREERS_SECTIONS: SectionsContribution = {
    sections: {
        advancement: {
            owner: 'wfrpcareers',
            group: 'heroes',
            mechanic: true,
            book: advancementBook,
            items: itemsFromShape(
                AdvancementRulesSchema.shape,
                DEFAULT_ADVANCEMENT_RULES
            ),
        },
    },
};
