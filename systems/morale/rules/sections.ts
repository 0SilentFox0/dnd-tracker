import { z } from 'zod';

import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { itemsFromShape } from '@/lib/utils/systems-kit/rules';

export const MoraleRulesSchema = z.strictObject({
    enabled: z.boolean(),
    cap: z.number().int().min(1).max(10),
});

export const DEFAULT_MORALE_RULES: z.output<typeof MoraleRulesSchema> = {
    enabled: true,
    cap: 3,
};

declare module '@/lib/utils/rules/section-shapes' {
    interface RulesetExtensions {
        morale: z.output<typeof MoraleRulesSchema>;
    }
}

export const MORALE_SECTIONS: SectionsContribution = {
    sections: {
        morale: {
            owner: 'morale',
            group: 'survival',
            mechanic: true,
            labels: 'rulesMorale',
            items: itemsFromShape(
                MoraleRulesSchema.shape,
                DEFAULT_MORALE_RULES
            ),
        },
    },
};
