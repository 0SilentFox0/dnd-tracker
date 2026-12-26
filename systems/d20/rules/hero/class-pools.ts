import { classPoolKey } from '@/lib/utils/systems-kit/items';
import { columnValueAt } from '@/systems/d20/rules/classes/column-value';
import type { AbilityPool } from '@/types/battle';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';

export function classPools(
    entries: readonly ResolvedClassEntry[]
): Record<string, AbilityPool> {
    const out: Record<string, AbilityPool> = {};

    for (const { class: cls, level } of entries) {
        if (!cls) continue;

        for (const column of cls.columns ?? []) {
            if (!column.pool) continue;

            const max = columnValueAt(column, level);

            if (typeof max === 'number' && max > 0)
                out[classPoolKey(cls.id, column.key)] = {
                    label: column.label,
                    max,
                    rest: column.pool.rest,
                    ...(column.pool.regain && { regain: column.pool.regain }),
                };
        }
    }

    return out;
}
