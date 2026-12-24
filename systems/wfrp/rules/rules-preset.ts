import { RulesetSchema } from '@/lib/utils/battle/kit';
import type { RulesPreset } from '@/lib/utils/rules/systems/rules-presets';

export const WFRP_RULES_PRESET = {
    outOfCombat: { persistResources: true, xp: true },
    spellIngredients: { enabled: true },
    edition: { preset: 'canon5e' },
} as const satisfies RulesPreset;

export const WFRP_RULES = RulesetSchema.parse({
    system: { key: 'wfrp' },
    classes: { enabled: false },
    concentration: { enabled: false },
    conditions: { enabled: false },
    actions: { enabled: false },
    outOfCombat: { persistResources: true, xp: true },
    spellIngredients: { enabled: true },
    encounters: { balance: 'fair' },
});
