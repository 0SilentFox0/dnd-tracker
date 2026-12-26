import { rebase } from '@/lib/utils/common/records/rebase';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { CharacterFormData } from '@/types/characters';

/** The user's edits since `seed` laid over the `fresh` hero. Characteristics hold the ledger of paid advances, so once they moved they come from `fresh` whole. */
export function rebaseFormData(
    seed: CharacterFormData,
    current: CharacterFormData,
    fresh: CharacterFormData
): CharacterFormData {
    const moved = !jsonEqual(seed.systemBaseline, fresh.systemBaseline);

    const merged = rebase(seed, current, fresh);

    return {
        ...merged,
        characteristics: moved ? fresh.characteristics : current.characteristics,
        systemBaseline: fresh.systemBaseline,
    };
}
