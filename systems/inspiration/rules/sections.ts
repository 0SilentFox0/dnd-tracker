import { z } from 'zod';

import { inspirationLine } from './book';

import { type SectionsContribution } from '@/lib/utils/battle/kit';

declare module '@/lib/utils/rules/section-shapes' {
    interface OutOfCombatRulesExtensions {
        inspiration: boolean;
    }
}

export const INSPIRATION_SECTIONS: SectionsContribution = {
    extend: {
        outOfCombat: {
            inspiration: {
                schema: z.boolean(),
                default: false,
                bookLine: inspirationLine,
            },
        },
    },
};
