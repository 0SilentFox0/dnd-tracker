import { DIFFICULTY_SL, type DifficultyKey } from '../percentile/difficulty';
import {
    resolvePercentileTest,
    type SlModel,
    type TestMode,
} from '../percentile/resolve';
import { unitsSlOf } from '../percentile/units-sl';
import { ENDEAVOUR_DIFFICULTY } from './constants';
import type { TestOutcome } from '../percentile/resolve';

import type { Rng } from '@/lib/utils/common/rng';

export type DowntimeRollOptions = {
    difficulty?: DifficultyKey;
    slModel?: SlModel;
    doubles?: boolean;
    mode?: TestMode;
    slBonus?: number;
    /** On success the unit die stands in for the SL when it is better */
    unitsSl?: boolean;
};

export function rollDowntimeTest(
    target: number,
    rng: Rng,
    presetRoll?: number,
    {
        difficulty = ENDEAVOUR_DIFFICULTY,
        slModel,
        doubles = false,
        mode = 'normal',
        slBonus = 0,
        unitsSl = false,
    }: DowntimeRollOptions = {}
): { test: TestOutcome; passed: boolean } {
    const r = resolvePercentileTest({
        target,
        slModifier: DIFFICULTY_SL[difficulty] + slBonus,
        slModel,
        doubles,
        mode,
        rng,
        presetRoll,
    });

    const passed = r.outcome === 'success' || r.outcome === 'critical';

    return {
        test: {
            roll: r.roll,
            target: r.target,
            sl: unitsSl ? unitsSlOf(r.sl, r.roll, passed) : r.sl,
            outcome: r.outcome,
        },
        passed,
    };
}
