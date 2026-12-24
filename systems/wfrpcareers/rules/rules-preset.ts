import type { RulesPreset } from '@/lib/utils/rules/systems/rules-presets';
import {
    CANON_ADVANCE_MAX,
    CHARACTERISTIC_PURCHASE_COSTS,
    SKILL_PURCHASE_COSTS,
} from '@/systems/wfrpcareers/rules/advancement/canon';

export const WFRPCAREERS_RULES_PRESET = {
    advancement: {
        characteristic: {
            brackets: CHARACTERISTIC_PURCHASE_COSTS.map((cost, i) => ({
                upTo: i + 1,
                cost,
            })),
            max: CANON_ADVANCE_MAX,
        },
        skill: {
            brackets: SKILL_PURCHASE_COSTS.map((cost, i) => ({
                upTo: i + 1,
                cost,
            })),
            max: CANON_ADVANCE_MAX,
        },
    },
} as const satisfies RulesPreset;
