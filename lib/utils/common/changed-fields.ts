import { jsonEqual } from './stable-stringify';

/** The fields of `after` that differ from the seed: what an edit sends, so it cannot undo writes made meanwhile */
export function changedFields<T extends object>(
    before: T,
    after: T
): Partial<T> {
    return Object.fromEntries(
        Object.entries(after).filter(
            ([key, value]) => !jsonEqual(before[key as keyof T], value)
        )
    ) as Partial<T>;
}
