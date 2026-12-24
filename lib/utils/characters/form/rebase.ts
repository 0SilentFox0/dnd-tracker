import { isRecord } from '@/lib/utils/common/is-record';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { CharacterFormData } from '@/types/characters';

const isNames = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((item) => typeof item === 'string');

function rebase(was: unknown, now: unknown, next: unknown): unknown {
    if (jsonEqual(was, now)) return next;

    if (isNames(was) && isNames(now) && isNames(next))
        return [
            ...next.filter((n) => now.includes(n) || !was.includes(n)),
            ...now.filter((n) => !was.includes(n) && !next.includes(n)),
        ];

    if (isRecord(was) && isRecord(now) && isRecord(next))
        return Object.fromEntries(
            [...new Set([...Object.keys(next), ...Object.keys(now)])]
                .filter((key) => key in now || !(key in was))
                .map((key) => [key, rebase(was[key], now[key], next[key])])
                .filter(([, value]) => value !== undefined)
        );

    return now;
}

/** The user's edits since `seed` laid over the `fresh` hero. Characteristics hold the ledger of paid advances, so once they moved they come from `fresh` whole. */
export function rebaseFormData(
    seed: CharacterFormData,
    current: CharacterFormData,
    fresh: CharacterFormData
): CharacterFormData {
    const moved = !jsonEqual(seed.systemBaseline, fresh.systemBaseline);

    const merged = rebase(seed, current, fresh) as CharacterFormData;

    return {
        ...merged,
        characteristics: moved ? fresh.characteristics : current.characteristics,
        systemBaseline: fresh.systemBaseline,
    };
}
