import { fortuneMax, readCharacteristics } from './characteristics/keys';

import { textRef } from '@/lib/utils/battle/kit';
import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';

export const WFRP_POOLS: readonly ResourcePoolSpec[] = [
    {
        key: 'fortune',
        label: textRef('rest.resources.fortune'),
        bound: 9,
        max: (row) => fortuneMax(readCharacteristics(row)),
        editableBy: 'owner',
        onReset: 'max',
        keepOnRest: true,
    },
    {
        key: 'fate',
        label: textRef('rest.resources.fate'),
        bound: 9,
        max: (row) => readCharacteristics(row).fate,
        editableBy: 'owner',
        onReset: 'drop',
        keepOnRest: true,
    },
    {
        key: 'sin',
        label: textRef('rest.resources.sin'),
        bound: 10,
        max: () => 10,
        editableBy: 'dm',
        onReset: 'keep',
        keepOnRest: true,
    },
];
