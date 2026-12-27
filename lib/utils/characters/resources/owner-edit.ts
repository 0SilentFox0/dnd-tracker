import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';
import type { ResourcesEditBody } from '@/types/characters/operations';

const OWNER_EDITABLE = new Set([
    'hp',
    'tempHp',
    'hpChange',
    'slotsSpent',
    'copies',
]);

export const ownerMayEdit = (
    body: ResourcesEditBody,
    specs: readonly ResourcePoolSpec[] = []
) =>
    Object.entries(body).every(([key, value]) => {
        if (value === undefined) return true;

        if (key === 'pools')
            return Object.keys(value as object).every(
                (k) => specs.find((s) => s.key === k)?.editableBy === 'owner'
            );

        if (key === 'charges')
            return Object.keys(value as object).every(isMagicPool);

        return OWNER_EDITABLE.has(key);
    });
