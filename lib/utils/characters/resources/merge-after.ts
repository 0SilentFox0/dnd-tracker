import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

export const sameStored = (a: unknown, b: unknown): boolean =>
    jsonEqual(a ?? 0, b ?? 0);

/** Record-valued keys merge into the locked row's record, so a concurrent writer's entries survive */
export function mergeResourcesAfter(
    now: Record<string, unknown>,
    after: Record<string, number | Record<string, number>>
): Record<string, unknown> {
    const merged: Record<string, unknown> = { ...now };

    for (const [k, v] of Object.entries(after)) {
        const cur = now[k];

        merged[k] =
            typeof v === 'object' && typeof cur === 'object' && cur !== null
                ? { ...cur, ...v }
                : v;
    }

    return merged;
}
