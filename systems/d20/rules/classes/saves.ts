import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';

export function classSaveKeys(
    entries: readonly Pick<ResolvedClassEntry, 'class'>[]
): AbilityKey[] {
    const fromClass = entries[0]?.class?.savingThrows ?? [];

    return ABILITY_KEYS.filter((key) => fromClass.includes(key));
}

export function classSaves(
    entries: ResolvedClassEntry[],
    manual: unknown
): AbilityKey[] {
    const fromClass = classSaveKeys(entries);

    const manualMap =
        manual && typeof manual === 'object'
            ? (manual as Record<string, unknown>)
            : {};

    return ABILITY_KEYS.filter(
        (key) => fromClass.includes(key) || manualMap[key] === true
    );
}
