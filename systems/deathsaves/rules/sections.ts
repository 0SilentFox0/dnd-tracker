import { z } from 'zod';

import { deathSavesBook } from './book';

import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { itemsFromShape } from '@/lib/utils/systems-kit/rules';

export const DeathSavesRulesSchema = z.strictObject({
    enabled: z.boolean(),
    unitsDieAtZero: z.boolean(),
});

export const DEFAULT_DEATH_SAVES_RULES: z.output<typeof DeathSavesRulesSchema> =
    { enabled: false, unitsDieAtZero: true };

declare module '@/lib/utils/rules/section-shapes' {
    interface RulesetExtensions {
        deathSaves: z.output<typeof DeathSavesRulesSchema>;
    }
}

export const DEATHSAVES_SECTIONS: SectionsContribution = {
    sections: {
        deathSaves: {
            owner: 'deathsaves',
            group: 'survival',
            mechanic: true,
            labels: 'rulesDeathSaves',
            book: deathSavesBook,
            items: itemsFromShape(
                DeathSavesRulesSchema.shape,
                DEFAULT_DEATH_SAVES_RULES
            ),
        },
    },
};
