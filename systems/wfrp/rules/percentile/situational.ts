import { testKeyMatches, type WfrpTestRef } from './test-bonus';

import type { SheetSituational } from '@/systems/wfrp/rules/characteristics/sheet-block';

/** Sheet entries the roll of `ref` may declare, one per source and situation */
export function situationsFor(
    entries: readonly SheetSituational[] | undefined,
    ref: WfrpTestRef
): SheetSituational[] {
    const seen = new Set<string>();

    return (entries ?? []).filter((e) => {
        const key = `${e.when}|${e.source}`;

        if (seen.has(key) || !testKeyMatches(e.test, ref)) return false;

        seen.add(key);

        return true;
    });
}
