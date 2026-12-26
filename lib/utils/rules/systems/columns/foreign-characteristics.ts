import { isRecord } from '@/lib/utils/common/records/is-record';
import { settleOwnStarts } from '@/lib/utils/rules/scales/own-start';
import { keepStoredColumns } from '@/lib/utils/rules/systems/columns/stored-columns';
import { extOf } from '@/lib/utils/rules/systems/module-ext';
import type { SystemData } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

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

    const next = keepStoredColumns(
        Object.keys(ext).length > 0 ? { ...rest, ext } : rest,
        stored
    ) as SystemData;

    return settleOwnStarts(next, stored);
}
