import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import type { RulesEdition } from '@/lib/constants/rules';
import type { Ruleset } from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type { EncounterBudget } from '@/lib/utils/rules/systems/types';
import {
    BUDGET_2024,
    ENCOUNTER_MULTIPLIERS,
    THRESHOLDS_2014,
} from '@/systems/d20/constants/encounters';

const partySums =
    (table: Record<number, readonly number[]>, columns: number) =>
    (heroLevels: readonly number[]): number[] =>
        Array.from({ length: columns }, (_, i) =>
            heroLevels.reduce(
                (sum, level) =>
                    sum + table[clamp(Math.round(level), 1, MAX_CLASS_LEVEL)][i],
                0
            )
        );

function multiplier2014(monsters: number, partySize: number): number {
    if (monsters <= 0) return 1;

    const base =
        monsters === 1
            ? 1
            : monsters === 2
              ? 2
              : monsters <= 6
                ? 3
                : monsters <= 10
                  ? 4
                  : monsters <= 14
                    ? 5
                    : 6;

    const step = partySize < 3 ? 1 : partySize >= 6 ? -1 : 0;

    return ENCOUNTER_MULTIPLIERS[
        clamp(base + step, 0, ENCOUNTER_MULTIPLIERS.length - 1)
    ];
}

export const D20_ENCOUNTER_BUDGETS: Record<RulesEdition, EncounterBudget> = {
    '2014': {
        difficulties: ['easy', 'medium', 'hard', 'deadly'],
        defaultDifficulty: 'medium',
        thresholds: partySums(THRESHOLDS_2014, 4),
        multiplier: multiplier2014,
    },
    '2024': {
        difficulties: ['low', 'moderate', 'high'],
        defaultDifficulty: 'moderate',
        thresholds: partySums(BUDGET_2024, 3),
        multiplier: () => 1,
    },
};

export const d20EncounterBudget = (
    rules: Pick<Ruleset, 'encounters'>
): EncounterBudget => D20_ENCOUNTER_BUDGETS[rules.encounters.edition];
