import type { SaveVerdict, SaveVerdictInput } from './types';

import { savesOf } from '@/lib/utils/battle/saves/access';

const PASSED_FACTOR = { none: 0, half: 0.5, full: 1 } as const;

/** What a rolled save comes to: the system's own judgement, or pass and fail by the table */
export function saveVerdict(input: SaveVerdictInput): SaveVerdict {
    const saves = savesOf(input.rules);

    if (saves.verdict) return saves.verdict(input);

    const { result, onSuccess, evasive } = input;

    const { success } = result;

    return {
        success,
        damageFactor: evasive
            ? saves.evasion.factor(success, true)
            : success
              ? PASSED_FACTOR[onSuccess]
              : 1,
    };
}
