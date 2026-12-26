import { API_ERRORS } from '@/lib/constants/api-errors';
import { ContentError } from '@/lib/utils/api/content-error';
import { clamp } from '@/lib/utils/common/clamp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    ResourcePoolRow,
    ResourcePoolSpec,
} from '@/lib/utils/rules/systems/types';
import type { PoolValues, ResourcesStored } from '@/types/characters/operations';

export type { PoolValues };

export const poolsOf = (rules: Ruleset): readonly ResourcePoolSpec[] =>
    ruleSystemOf(rules).resources?.pools ?? [];

export function poolValue(
    stored: ResourcesStored | null | undefined,
    key: string
): number | undefined {
    const value = stored?.[key];

    return typeof value === 'number' ? value : undefined;
}

export function poolValues(
    stored: ResourcesStored,
    specs: readonly ResourcePoolSpec[]
): PoolValues {
    return Object.fromEntries(
        specs.flatMap(({ key }) => {
            const value = poolValue(stored, key);

            return value === undefined ? [] : [[key, value]];
        })
    );
}

export function clampPool(
    spec: ResourcePoolSpec,
    row: ResourcePoolRow,
    value: number
): number {
    return clamp(
        Math.trunc(value),
        0,
        spec.max(row) ?? Number.POSITIVE_INFINITY
    );
}

export function resetPools(
    stored: ResourcesStored,
    specs: readonly ResourcePoolSpec[],
    row: ResourcePoolRow
): PoolValues {
    return Object.fromEntries(
        specs.flatMap((spec): [string, number][] => {
            if (spec.onReset === 'drop') return [];

            const kept = poolValue(stored, spec.key);

            if (spec.onReset === 'keep')
                return kept === undefined ? [] : [[spec.key, kept]];

            const max = spec.max(row);

            const value = max ?? kept;

            return value === undefined ? [] : [[spec.key, value]];
        })
    );
}

export function restPools(
    stored: ResourcesStored,
    specs: readonly ResourcePoolSpec[]
): PoolValues {
    return poolValues(
        stored,
        specs.filter((spec) => spec.keepOnRest)
    );
}

/** Unknown key → 422; above `bound` → 400 shaped like the Zod issue the schema used to give */
export function assertPoolBody(
    pools: PoolValues | undefined,
    specs: readonly ResourcePoolSpec[]
) {
    for (const [key, value] of Object.entries(pools ?? {})) {
        const spec = specs.find((s) => s.key === key);

        if (!spec) throw new ContentError(API_ERRORS.RESOURCE_POOL_UNKNOWN, 422);

        if (value > spec.bound)
            throw new ContentError(API_ERRORS.INVALID_BODY, 400, [
                {
                    origin: 'number',
                    code: 'too_big',
                    maximum: spec.bound,
                    inclusive: true,
                    path: ['pools', key],
                    message: `Too big: expected number to be <=${spec.bound}`,
                },
            ]);
    }
}
