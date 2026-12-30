import type { z } from 'zod';

import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { itemsFromShape } from '@/lib/utils/systems-kit/rules';
import { EditionRulesSchema } from '@/systems/wfrp/rules/edition/schema';
import { TablesRulesSchema } from '@/systems/wfrp/rules/tables/schema';

declare module '@/lib/utils/rules/section-shapes' {
    interface RulesetExtensions {
        tables: z.output<typeof TablesRulesSchema>;
        edition: z.output<typeof EditionRulesSchema>;
    }
}

export const WFRP_SECTIONS: SectionsContribution = {
    sections: {
        edition: {
            owner: 'wfrp',
            group: 'world',
            mechanic: true,
            book: null,
            items: itemsFromShape(EditionRulesSchema.shape, {
                preset: 'legacy',
            }),
        },
        tables: {
            owner: 'wfrp',
            group: 'world',
            mechanic: true,
            playerHidden: true,
            items: itemsFromShape(TablesRulesSchema.shape, {}),
            merge: (current, patch) => ({
                next: Object.fromEntries(
                    Object.entries({ ...current, ...patch }).filter(
                        ([, rows]) => rows !== null
                    )
                ),
            }),
        },
    },
};
