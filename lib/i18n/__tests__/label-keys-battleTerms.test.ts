import { describe } from 'vitest';

import { expectLabelKeys } from '../test/label-keys';

import { D20_ENCOUNTER_BUDGETS } from '@/systems/d20/rules/balance/encounter-budget';
import {
    CRITICAL_FAIL_EFFECTS,
    CRITICAL_SUCCESS_EFFECTS,
} from '@/systems/d20/rules/crit/attack-table';
import {
    SAVE_FAIL_EFFECTS,
    SAVE_SUCCESS_EFFECTS,
} from '@/systems/d20/rules/crit/save-table';
import type { CriticalEffect } from '@/types/battle/crits';

const critKeys = (effects: CriticalEffect[]) =>
    effects.flatMap((e) => [
        `${e.id}.name`,
        `${e.id}.description`,
        ...Array.from(
            { length: e.flavorCount },
            (_, i) => `${e.id}.flavor.${i + 1}`
        ),
    ]);

describe('battleTerms has translations', () => {
    expectLabelKeys(
        'battleTerms',
        'crits.attack.success',
        critKeys(CRITICAL_SUCCESS_EFFECTS)
    );
    expectLabelKeys(
        'battleTerms',
        'crits.attack.fail',
        critKeys(CRITICAL_FAIL_EFFECTS)
    );
    expectLabelKeys(
        'battleTerms',
        'crits.save.success',
        critKeys(SAVE_SUCCESS_EFFECTS)
    );
    expectLabelKeys(
        'battleTerms',
        'crits.save.fail',
        critKeys(SAVE_FAIL_EFFECTS)
    );
    expectLabelKeys('battleTerms', 'encounterDifficulty', [
        'trivial',
        ...D20_ENCOUNTER_BUDGETS['2014'].difficulties,
        ...D20_ENCOUNTER_BUDGETS['2024'].difficulties,
    ]);
});
