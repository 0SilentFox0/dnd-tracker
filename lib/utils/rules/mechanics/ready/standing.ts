import type { ReadyMechanicId } from './ids';

import { isRecord } from '@/lib/utils/common/records/is-record';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const recordOf = (value: unknown): Record<string, unknown> =>
    isRecord(value) ? value : {};

const moduleListOf = (
    stored: unknown,
    rules: Ruleset
): unknown[] | undefined => {
    const listed = recordOf(recordOf(stored).system).modules;

    // an invalid stored list is ignored by every reader, the preset stands
    return rules.system.modules && Array.isArray(listed) ? listed : undefined;
};

/**
 * What the campaign had of a replaced module: `listed` = it was in effect; `removed` = the preset has it but the
 * stored list lacks it, so the DM took it out; `undefined` = it never had it.
 */
export function moduleStanding(
    stored: unknown,
    rules: Ruleset,
    meta: SystemMeta | undefined,
    {
        module,
        mechanics,
    }: { module: string; mechanics: readonly ReadyMechanicId[] }
): 'listed' | 'removed' | undefined {
    const modules = moduleListOf(stored, rules);

    const inPreset =
        !!meta?.preset &&
        (mechanics.some((id) => meta.preset?.mechanics?.includes(id)) ||
            meta.preset.modules.includes(module));

    if (modules ? modules.includes(module) : inPreset) return 'listed';

    return inPreset ? 'removed' : undefined;
}
