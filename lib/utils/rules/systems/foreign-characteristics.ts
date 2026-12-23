import { isRecord } from '@/lib/utils/common/is-record';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import { keepStoredColumns } from '@/lib/utils/rules/systems/stored-columns';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

const extOf = (value: unknown): SystemData =>
    isRecord(value) && isRecord(value.ext) ? value.ext : {};

/**
 * Whole write of a unit's `characteristics`: `own` plus what the base does not know, module entries of `ext` and
 * the keys its `keepForeign` names, where `given` (the written row) wins over `stored`.
 */
export function withForeignCharacteristics(
    system: RuleSystemDefinition,
    {
        own,
        given,
        stored,
    }: { own?: SystemData; given?: unknown; stored?: unknown }
): SystemData | undefined {
    const ext = { ...extOf(stored), ...extOf(given) };

    if (!own && Object.keys(extOf(given)).length === 0) return undefined;

    const { keepForeign } = system.characteristics;

    const { ext: _ext, ...rest } = [given, stored].reduce<SystemData>(
        (next, from) => keepForeign?.(from, next) ?? next,
        own ?? (isRecord(stored) ? stored : {})
    );

    return keepStoredColumns(
        Object.keys(ext).length > 0 ? { ...rest, ext } : rest,
        stored
    ) as SystemData;
}
