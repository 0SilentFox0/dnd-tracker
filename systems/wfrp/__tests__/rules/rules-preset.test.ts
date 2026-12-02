import { describe, expect, it } from 'vitest';

import { parseRules } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

describe('WFRP_RULES', () => {
    it('keeps the effective shape of the pre-Q7 preset that named d20 sections', () => {
        const legacy = parseRules({
            system: { key: 'wfrp' },
            morale: { enabled: false },
            classes: { enabled: false },
            deathSaves: { enabled: false },
            concentration: { enabled: false },
            conditions: { enabled: false },
            actions: { enabled: false },
            outOfCombat: { persistResources: true, xp: true, inspiration: false },
            spellIngredients: { enabled: true },
            encounters: { balance: 'fair' },
        });

        const { morale: legacyMorale, ...legacyRest } = legacy;

        const { morale, ...rest } = parseRules(WFRP_RULES);

        expect(rest).toStrictEqual(legacyRest);
        expect(legacyMorale.enabled).toBe(false);
        // wfrp has no morale module, so nothing reads this section
        expect(morale.enabled).toBe(true);
    });
});
