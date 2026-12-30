import type { SaveVerdict, SaveVerdictInput } from './types';

import { savesOf } from '@/lib/utils/battle/saves/access';

const PASSED_FACTOR = { none: 0, half: 0.5, full: 1 } as const;

/** The system's own judgement, else pass and fail by the table; `evadedFactor` replaces the table for an evasive target */
export function saveVerdict(
    input: SaveVerdictInput,
    evadedFactor?: number
): SaveVerdict {
    const saves = savesOf(input.rules);

    if (saves.verdict) return saves.verdict(input);

    const { result, onSuccess } = input;

    const { success } = result;

    return {
        success,
        damageFactor:
            evadedFactor ?? (success ? PASSED_FACTOR[onSuccess] : 1),
    };
}
